import { OpenAI } from 'openai';
import { EducationEntry, User } from '../entities/User';
import { formatMonthYear } from '../utils/dateFormat';
import { educationHasCompleteDates, resolveEducationEntries } from '../utils/education';

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const openaiModel = process.env.OPENAI_MODEL || 'gpt-4o-mini';

type NormalizedExperience = {
    companyName: string;
    workLocation?: string;
    workStartDate: string;
    workEndDate: string;
};

function parseJsonFromCompletion(text: string) {
    const jsonStart = text.indexOf('{');
    const jsonEnd = text.lastIndexOf('}') + 1;
    if (jsonStart === -1 || jsonEnd <= jsonStart) {
        throw new Error('No JSON object found in OpenAI response');
    }
    return JSON.parse(text.substring(jsonStart, jsonEnd));
}

function addMonths(date: Date, months: number): Date {
    const result = new Date(date.getFullYear(), date.getMonth(), 1);
    result.setMonth(result.getMonth() + months);
    return result;
}

function getProfileGraduationDate(user: User): Date | null {
    const entries = resolveEducationEntries(user).filter((e) => educationHasCompleteDates(e));
    if (!entries.length) return null;

    return entries.reduce((latest, entry) => {
        const end =
            entry.educationEndDate.trim().toLowerCase() === 'present'
                ? new Date()
                : new Date(entry.educationEndDate);
        return end > latest ? end : latest;
    }, new Date(0));
}

function getUserCareerTimeline(user: User) {
    const birthdayDate = user.birthday
        ? new Date(user.birthday)
        : new Date(Date.now() - 25 * 365.25 * 24 * 60 * 60 * 1000);

    const profileGraduation = getProfileGraduationDate(user);
    const graduationDateObj = profileGraduation
        ? new Date(profileGraduation.getFullYear(), profileGraduation.getMonth(), 1)
        : new Date(new Date(birthdayDate).setFullYear(birthdayDate.getFullYear() + 22));

    const graduationDate = graduationDateObj.toISOString().split('T')[0];
    const totalYears = Math.max(
        0,
        Math.floor((Date.now() - graduationDateObj.getTime()) / (1000 * 60 * 60 * 24 * 365))
    );

    return { birthdayDate, graduationDate, graduationDateObj, totalYears };
}

/** Three non-overlapping roles after graduation, most recent first. */
function computeThreeCareerPeriods(graduationDate: Date): Pick<NormalizedExperience, 'workStartDate' | 'workEndDate'>[] {
    const grad = new Date(graduationDate.getFullYear(), graduationDate.getMonth(), 1);
    const now = new Date();
    const totalMonths = Math.max(
        18,
        (now.getFullYear() - grad.getFullYear()) * 12 + (now.getMonth() - grad.getMonth())
    );
    const monthsPerRole = Math.floor(totalMonths / 3);

    const chronological: Pick<NormalizedExperience, 'workStartDate' | 'workEndDate'>[] = [];
    for (let role = 0; role < 3; role++) {
        const startDate = addMonths(grad, role * monthsPerRole);
        if (role === 2) {
            chronological.push({
                workStartDate: formatMonthYear(startDate),
                workEndDate: 'Present'
            });
        } else {
            const endDate = addMonths(grad, (role + 1) * monthsPerRole - 1);
            chronological.push({
                workStartDate: formatMonthYear(startDate),
                workEndDate: formatMonthYear(endDate)
            });
        }
    }

    return chronological.reverse();
}

function normalizeProfileExperiences(user: User): NormalizedExperience[] {
    const normalizedExperiences: NormalizedExperience[] = [];

    for (const item of (Array.isArray(user.workExperiences) ? user.workExperiences : []).slice(0, 3)) {
        const companyName = item?.companyName?.trim();
        const workLocation = item?.workLocation?.trim();
        const workStartDate = formatMonthYear(item?.workStartDate);
        const workEndDate = formatMonthYear(item?.workEndDate);

        if (!companyName || !workStartDate || !workEndDate) continue;
        normalizedExperiences.push({
            companyName,
            workLocation,
            workStartDate,
            workEndDate
        });
    }

    return normalizedExperiences;
}

function enforceUserEducationDates(resumeData: any, entries: EducationEntry[]) {
    const complete = entries.filter((e) => educationHasCompleteDates(e));
    if (!complete.length || !Array.isArray(resumeData?.education)) return resumeData;

    resumeData.education = complete.map((e, index) => {
        const gen = resumeData.education[index] || {};
        const dateRange = `${formatMonthYear(e.educationStartDate)} – ${formatMonthYear(e.educationEndDate)}`;
        return {
            ...gen,
            Institution: e.institution,
            GraduationDate: dateRange
        };
    });
    return resumeData;
}

function enforceUserCompanies(resumeData: any, normalizedExperiences: {
    companyName: string;
    workLocation?: string;
    workStartDate: string;
    workEndDate: string;
}[]) {
    if (!Array.isArray(resumeData?.experience) || !normalizedExperiences.length) return resumeData;

    const sourceExperience = resumeData.experience;
    resumeData.experience = normalizedExperiences.map((item, index) => {
        const generated = sourceExperience[index] || {};
        return {
            ...generated,
            Company: item.companyName,
            Dates: `${item.workStartDate} - ${item.workEndDate}`,
            Location: item.workLocation || generated.Location || 'N/A'
        };
    });

    return resumeData;
}

function enforceUserUniversities(resumeData: any, universityNames: string[]) {
    if (!universityNames.length) return resumeData;
    const generated = Array.isArray(resumeData?.education) ? resumeData.education : [];
    resumeData.education = universityNames.map((name, index) => ({
        ...(generated[index] || {}),
        Institution: name
    }));
    return resumeData;
}

async function fetchJdAlignedCompanyNames(
    jobDescription: string,
    profileCompanies: string[],
    attempt: number
): Promise<{ companyName: string; workLocation?: string }[]> {
    const prompt = `
Analyze the job description below and identify exactly 3 companies that would be realistic prior employers for a candidate applying to this role.

Job Description:
[${jobDescription}]

Return JSON in this exact format:
{
  "companies": [
    {
      "companyName": "Company Name",
      "workLocation": "City, State"
    }
  ]
}

Rules:
1. Return EXACTLY 3 companies — no more, no fewer.
2. Select companies whose industry, domain, and core functional areas are similar to and align with the job description.
3. Prefer relatively small-scale employers: startups, boutique firms, regional businesses, or SMBs (roughly under 500 employees). Avoid Fortune 500, household-name giants, and well-known mega-corporations.
4. Use realistic, diverse company names. Each company must be unique.
5. Do NOT use any company from the job description itself (including the hiring employer).
6. Do NOT use any company from the candidate profile: ${profileCompanies.length ? profileCompanies.join(', ') : 'none listed'}.
7. Assign realistic US locations that fit each company's industry and size.
${attempt > 0 ? '8. Your previous response did not include 3 valid companies. You MUST return exactly 3 this time.' : ''}
`;

    const completion = await openai.chat.completions.create({
        model: openaiModel,
        messages: [
            {
                role: 'system',
                content: 'You are an expert recruiter who knows small and mid-sized companies across industries. Respond with valid JSON only.'
            },
            { role: 'user', content: prompt }
        ],
        temperature: 0.5
    });

    const text = completion.choices[0].message?.content || '';
    const parsed = parseJsonFromCompletion(text);
    const companies = Array.isArray(parsed?.companies) ? parsed.companies : [];

    const discovered: { companyName: string; workLocation?: string }[] = [];
    const seen = new Set<string>();
    for (const item of companies) {
        const companyName = item?.companyName?.trim();
        const workLocation = item?.workLocation?.trim();
        if (!companyName) continue;
        const key = companyName.toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        discovered.push({ companyName, workLocation });
    }

    return discovered;
}

export async function discoverJdAlignedCompanies(
    jobDescription: string,
    user: User
): Promise<NormalizedExperience[]> {
    const { graduationDateObj } = getUserCareerTimeline(user);
    const careerPeriods = computeThreeCareerPeriods(graduationDateObj);
    const profileCompanies = (Array.isArray(user.workExperiences) ? user.workExperiences : [])
        .map((item) => item?.companyName?.trim())
        .filter(Boolean);

    let discovered: { companyName: string; workLocation?: string }[] = [];
    for (let attempt = 0; attempt < 3 && discovered.length < 3; attempt++) {
        const batch = await fetchJdAlignedCompanyNames(jobDescription, profileCompanies, attempt);
        const seen = new Set(discovered.map((c) => c.companyName.toLowerCase()));
        for (const company of batch) {
            const key = company.companyName.toLowerCase();
            if (seen.has(key)) continue;
            seen.add(key);
            discovered.push(company);
            if (discovered.length >= 3) break;
        }
    }

    if (discovered.length < 3) {
        throw new Error('Failed to discover 3 JD-aligned companies');
    }

    return discovered.slice(0, 3).map((company, index) => ({
        companyName: company.companyName,
        workLocation: company.workLocation,
        workStartDate: careerPeriods[index].workStartDate,
        workEndDate: careerPeriods[index].workEndDate
    }));
}

export async function generateResume1WithOpenAI(jobDescription: string, user: User) {
    const normalizedExperiences = await discoverJdAlignedCompanies(jobDescription, user);
    return generateResumeWithOpenAI(jobDescription, user, { overrideExperiences: normalizedExperiences });
}

export async function generateResumeWithOpenAI(
    jobDescription: string,
    user: User,
    options?: { overrideExperiences?: NormalizedExperience[] }
) {

    console.log(user, '===== user  =======');

    const { birthdayDate, graduationDate, totalYears } = getUserCareerTimeline(user);
    const normalizedExperiences =
        options?.overrideExperiences ?? normalizeProfileExperiences(user);

    const resolvedEducation = resolveEducationEntries(user);
    const userUniversityNames = resolvedEducation
        .map((e) => e.institution.trim())
        .filter((name) => name.length > 0)
        .slice(0, 5);

    const profileEducationDatesLocked =
        resolvedEducation.length > 0 && resolvedEducation.every((e) => educationHasCompleteDates(e));

    const educationTimelinePrompt = profileEducationDatesLocked
        ? `
                    Education dates are stored on the user profile. Do NOT infer education years from birthday.
                    Use ONLY these exact date ranges for each school's GraduationDate field (format "Mon YYYY – Mon YYYY"):
                    ${resolvedEducation
                        .map(
                            (e, i) =>
                                `${i + 1}. ${e.institution}: ${formatMonthYear(e.educationStartDate)} – ${formatMonthYear(e.educationEndDate)}`
                        )
                        .join('\n')}
    `
        : `Special Instruction about Education Dates:

                    Education Timeline Rules:
                    1. Calculate exact dates based on birthday:
                       - If birthday is ${birthdayDate.toISOString().split('T')[0]}:
                         * Age 18 start: ${new Date(new Date(birthdayDate).setFullYear(birthdayDate.getFullYear() + 18)).toISOString().split('T')[0]}
                         * Age 22 graduation (Bachelor's): ${new Date(new Date(birthdayDate).setFullYear(birthdayDate.getFullYear() + 22)).toISOString().split('T')[0]}
                    2. Education must start exactly at age 18
                    3. First graduation (Bachelor's) must be exactly at age 22
                    4. Format graduation dates as "Month Year" (e.g., "May 2022")
                    5. All dates must align with the user's age
                    6. Can work while pursuing additional education`;

    const educationInstructionprompt =
        profileEducationDatesLocked && userUniversityNames.length === 1
            ? `
                    Education Section - User profile (FIXED — do NOT change institution or dates):
                    Exactly ONE education entry. Institution must be exactly: ${userUniversityNames[0]}.
                    GraduationDate must be exactly: ${formatMonthYear(resolvedEducation[0].educationStartDate)} – ${formatMonthYear(resolvedEducation[0].educationEndDate)}.
                    Generate Degree, RelevantCoursework, and Location consistent with that institution only; never alter the institution name or date range.
    `
            : profileEducationDatesLocked && userUniversityNames.length >= 2
              ? `
                    Education Section - User profile (FIXED — do NOT change institutions or dates):
                    Create exactly ${userUniversityNames.length} education entries in this order: ${userUniversityNames.join(', ')}.
                    For each entry i, Institution and GraduationDate must be exactly as listed in the timeline above. Never substitute, rename, or recalculate any institution or date.
    `
              : userUniversityNames.length === 1
                ? `
                    Education Section - User Provided University Name (MUST use exactly):
                    Use ONLY this institution for the "Institution" field: ${userUniversityNames[0]}.
                    Do NOT change or substitute this university name. Create exactly ONE education entry: Bachelor's degree only. Do NOT add Master's or any other degree. Generate RelevantCoursework, Location (use the location of the given university), and GraduationDate based on birthday/age rules (e.g. graduation at age 22). Institution must be exactly as listed above.
    `
                : userUniversityNames.length >= 2
                  ? `
                    Education Section - User Provided University Names (MUST use exactly):
                    Use ONLY these institution names for the "Institution" field: ${userUniversityNames.join(', ')}.
                    Do NOT change or substitute these university names. Generate degree, RelevantCoursework, Location (use the location of the given university), and GraduationDate as usual based on birthday/age rules. Create one education entry per listed university: use the first for Bachelor's, second for Master's, etc. Institution names must be exactly as listed above. Create exactly ${userUniversityNames.length} education entries.
    `
                  : `
                    Education Section:
                    University of Houston, Texas Southern University, Houston Christian University If not specific university is not defined
                    Please generate education university with these universities
                    Clearly state degrees earned, relevant coursework, educational highlights, and graduation dates.
    `;

    const userExperiencePrompt = normalizedExperiences.length
        ? `
                    ${options?.overrideExperiences
            ? `JD-Aligned Companies (MUST follow exactly — ignore any work history from the user profile):
                    After university graduation, the candidate worked at exactly 3 companies in this order (oldest to newest): company 1, company 2, company 3.
                    Use the 3 companies below (most recent first in the list):`
            : `User Provided Experience (MUST follow exactly — use ONLY these fixed companies from the profile, never substitute or invent others):`}
                    ${normalizedExperiences
                .map((experience, index) => `
                    ${index + 1}. Company: ${experience.companyName}
                       Dates: ${experience.workStartDate} - ${experience.workEndDate}
                       ${experience.workLocation ? `Location: ${experience.workLocation}` : 'Location: infer a realistic location only if needed'}
                    `)
                .join('\n')}
                    Rules:
                    1. Include all entries above in the Experience section.
                    2. Do not change any provided company names or date ranges.
                    3. Set the Location field for each experience entry to the location listed above.
                    4. Keep these entries in reverse chronological order in the final resume output.
                    5. Use only the company names listed above in the final Experience section.
                    6. Create exactly ${normalizedExperiences.length} experience entries in output.
                    ${options?.overrideExperiences
            ? '7. Do NOT substitute companies from the user profile or the job description employer.\n                    8. The first role (company 1) must start after graduation; all 3 roles must be included.'
            : '7. Do NOT invent, replace, or add companies beyond what is listed above.'}
                    `
        : '';

    const prompt = `
                    General Instruction:
                    
                    Recruiters are looking for evidence of impact on your resume, and hard numbers help with this.
                    That's the thing hiring managers look for at your level, and without it, your resume is not as strong as it could be.
                    Hiring managers look for impact on your resume, so using weak or ineffective language can hurt your resume's success rate. In this section, we've gone through each line of your resume and flagged any action verbs that might turn off employers.
                    A summary can be a powerful section on your resume - but only if it's done right. A weak summary can actually hurt your resume's success rate.
                    Please avoid mentioning same verbs more than 3 times. 

                    Every time you generate a resume, even if the job description is the same as a previous request, create a completely new and unique resume.
                    Use different wording, phrasing, and structure for each resume, so that no two resumes are alike, even for the same job description.
                    Vary the order and content of bullet points, examples, achievements, and skills.
                    Highlight different strengths, experiences, and aspects of the candidate's background in each version.
                    Do not reuse sentences, bullet points, or structure from previous outputs for the same job description.
                    Be creative and ensure each resume feels original and tailored.

                    Please create a complete, ATS-friendly resume carefully tailored for the specific job description below. 
                    The resume should include the following sections and be structured clearly in JSON format:
                    {
                        "summary": "Brief, impactful summary tailored closely to job requirements.",
                        
                        "skills": [
                            "Category: skill1, skill2, skill3",
                            "Another Category: skillA, skillB",
                            ....
                        ],
                        
                        "experience": [
                            {
                                "JobTitle": "Your Job Title",
                                "Company": "Company Name",
                                "Location": "City, State",
                                "Dates": "Start Date (Year - Month) – End Date (Year - Month)",
                                "Responsibilities": [
                                    "Detailed bullet point (1)",
                                    "Detailed bullet point (2)",
                                    "...at least 10 detailed, action-oriented bullet points per role, incorporating job description keywords..."
                                ]
                            }
                        ],

                        "education": [
                            {
                                "Degree": "Degree Earned",
                                "Institution": "University Name",
                                "Location": "City, State",
                                "GraduationDate": "Month Year (e.g., 'May 2022' for age 22 graduation)",
                                "RelevantCoursework": ["Course 1", "Course 2"]
                            }
                        ],

                        "certifications": [
                            {
                            "CertificationName": "Certification Title",
                            "IssuedBy": "Certifying Authority",
                            "IssueDate": "Month, Year"
                            }
                        ]
                    }

                    Instructions:

                    My birthday is ${birthdayDate.toISOString().split('T')[0]} (YYYY-MM-DD)

                    Experience Timeline Rules:

                    1. Calculate first job start date:
                       - First graduation date: ${graduationDate}
                       - First job must start in the same month as graduation
                    2. Can work while pursuing additional education (e.g., Master's)
                    3. Experience should be realistic and progressive:
                       - First role after graduation should be entry-level
                       - Can advance while studying for Master's
                       - No senior positions immediately after graduation
                    4. Example timeline based on graduation:
                       - First graduation: ${graduationDate}
                       - First job: Starts same month as graduation
                       - Master's: Can be pursued while working
                       - Career progression should reflect this timeline

                    Professional Summary:
                    Calculate total years of experience:
                    - Start date: ${graduationDate}
                    - Current date: ${new Date().toISOString().split('T')[0]}
                    - Total years: ${totalYears}

                    Provide a concise, general summary highlighting my professional expertise, core skills, key strengths, and technical competencies directly aligned with the job description. Include the total years of experience calculated above. Do not mention specific projects or companies.

                    Skills Section:
                    Clearly list technical and soft skills directly from the job description, and relevant to my professional background.
                    Generate the "Skills" section exactly in the format described, with dynamically appropriate categories and comma-separated skills per the job description.

                    Experience Section:
                    Generate detailed and professional descriptions for each position with at least 10 bullet points per experience, each bullet using action-oriented language. Clearly highlight responsibilities, technical skills, tools, measurable achievements, and relevant projects closely matching the job description. Incorporate keywords from the job description to optimize ATS compatibility.
                    
                    Important: 
                    1. List experiences in reverse chronological order (most recent first)
                    2. DO NOT mention or reference any companies from the job description
                    3. Focus on your achievements and impact, not the company's
                    4. Use industry-standard company names that are different from the job description
                    5. Keep descriptions focused on your role and contributions
                    6. Use diverse, realistic, and industry-appropriate company names for each experience entry. Do not use similar, repetitive, or generic company names (e.g., avoid using "Tech Solutions" or "ABC Corp" more than once). Each company name should be unique and reflect a variety of organizations within the relevant industry.
                    7. Exception: if User Provided Experience exists, use ONLY those company names and date ranges exactly as given.
                    8. For every experience entry, include a "Location" field (City, State) immediately associated with the company. When a location is provided in User Provided Experience, use it exactly.
                    
                    For each position in the Experience section:
                    Generate at least 10 bullet points describing your core responsibilities, accomplishments, and impact.

                    Every bullet point must:

                        Start with a strong, action-oriented verb.

                        Explicitly mention the specific technical or soft skills, tools, programming languages, frameworks, platforms, or methodologies used.

                        Clearly describe what you did, how you did it, and what technology or skill you leveraged.

                        Include measurable outcomes, quantifiable improvements, or specific impacts where possible (e.g., performance improvements, error reduction, process optimization, user growth).

                        Align closely with keywords and skills listed in the job description for maximum ATS compatibility.

                        Demonstrate both individual contributions and collaborative/teamwork where appropriate.

                        Show problem-solving, innovation, quality, or efficiency enhancements achieved in the role.

                    ${educationTimelinePrompt}
                    ${educationInstructionprompt}
                    ${userExperiencePrompt}

                    Certifications Section:
                    Include relevant certifications clearly named with the certifying organization and date issued.

                    Structure the resume professionally, clearly, and concisely, ideally fitting within 1–2 pages when formatted. Prioritize clarity, readability, and ATS optimization.

                    Inputs:
                    Here is the full job description:

                    [${jobDescription}]

                    Please generate the complete resume now in the structured JSON format as shown above.
                    `;

    const completion = await openai.chat.completions.create({
        model: openaiModel,
        messages: [
            { role: 'system', content: 'You are a professional resume writer.' },
            { role: 'user', content: prompt },
        ],
        temperature: 0.7,
    });

    // Extract JSON from response
    const text = completion.choices[0].message?.content || '';
    try {
        const parsedJson = parseJsonFromCompletion(text);
        let result = enforceUserCompanies(parsedJson, normalizedExperiences);
        result = enforceUserUniversities(result, userUniversityNames);
        if (profileEducationDatesLocked) {
            result = enforceUserEducationDates(result, resolvedEducation);
        }
        return result;
    } catch (e) {
        throw new Error('Failed to parse OpenAI response as JSON');
    }
}

export async function generateAnswerWithOpenAI(question: string, context: string) {
    const systemPrompt = context
        ? `You are an AI assistant.  Answer the user's question using the following context if relevant:\n\n${context}. Provide answers only.`
        : `You are an AI assistant. Answer the user's question based on your knowledge. Provide answers only.`;

    const completion = await openai.chat.completions.create({
        model: openaiModel,
        messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: question },
        ],
        temperature: 0.3,
    });

    return completion.choices[0].message.content;
}