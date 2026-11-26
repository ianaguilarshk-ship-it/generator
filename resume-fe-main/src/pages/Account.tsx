import { useState, useEffect } from 'react';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  Grid,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import { toast } from 'react-toastify';

import { useAuthStore } from '../store/authStore';
import { authAPI } from '../services/api';

type WorkExperienceForm = {
  companyName: string;
  workLocation: string;
  workStartDate: string;
  workEndDate: string;
  currentlyWorking: boolean;
};

const createEmptyWorkExperience = (): WorkExperienceForm => ({
  companyName: '',
  workLocation: '',
  workStartDate: '',
  workEndDate: '',
  currentlyWorking: false,
});

type EducationForm = {
  institution: string;
  educationStartDate: string;
  educationEndDate: string;
  currentlyEnrolled: boolean;
};

const createEmptyEducation = (): EducationForm => ({
  institution: '',
  educationStartDate: '',
  educationEndDate: '',
  currentlyEnrolled: false,
});

function educationFromUser(exp: {
  institution: string;
  educationStartDate: string;
  educationEndDate: string;
}): EducationForm {
  const end = exp.educationEndDate || '';
  return {
    institution: exp.institution ?? '',
    educationStartDate: exp.educationStartDate ?? '',
    educationEndDate: end.toLowerCase() === 'present' ? '' : end,
    currentlyEnrolled: end.toLowerCase() === 'present',
  };
}

function workExperienceFromUser(exp: { companyName: string; workLocation?: string; workStartDate: string; workEndDate: string }): WorkExperienceForm {
  return {
    companyName: exp.companyName ?? '',
    workLocation: exp.workLocation ?? '',
    workStartDate: exp.workStartDate ?? '',
    workEndDate: exp.workEndDate ?? '',
    currentlyWorking: (exp.workEndDate || '').toLowerCase() === 'present',
  };
}

const Account = () => {
  const { user, setAuth } = useAuthStore();
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    birthday: '',
    workExperiences: [createEmptyWorkExperience()],
    educationEntries: [createEmptyEducation()],
    languages: [''],
  });

  useEffect(() => {
    const load = async () => {
      if (!user) return;
      setFetching(true);
      try {
        const { user: fresh } = await authAPI.getProfile();
        setFormData({
          firstName: fresh.firstName ?? '',
          lastName: fresh.lastName ?? '',
          phone: fresh.phone ?? '',
          address: fresh.address ?? '',
          birthday: fresh.birthday ? (typeof fresh.birthday === 'string' ? fresh.birthday.slice(0, 10) : '') : '',
          workExperiences:
            fresh.workExperiences?.length ?
              fresh.workExperiences.map(workExperienceFromUser)
            : [createEmptyWorkExperience()],
          educationEntries:
            fresh.educationEntries?.length ?
              fresh.educationEntries.map(educationFromUser)
            : fresh.universityNames?.length ?
              fresh.universityNames.map((name: string) => ({
                institution: name,
                educationStartDate: '',
                educationEndDate: '',
                currentlyEnrolled: false,
              }))
            : [createEmptyEducation()],
          languages: fresh.languages?.length ? [...fresh.languages] : [''],
        });
      } catch {
        if (user) {
          setFormData({
            firstName: user.firstName ?? '',
            lastName: user.lastName ?? '',
            phone: user.phone ?? '',
            address: user.address ?? '',
            birthday: user.birthday ? (typeof user.birthday === 'string' ? user.birthday.slice(0, 10) : '') : '',
            workExperiences:
              user.workExperiences?.length ?
                user.workExperiences.map(workExperienceFromUser)
              : [createEmptyWorkExperience()],
            educationEntries:
              user.educationEntries?.length ?
                user.educationEntries.map(educationFromUser)
              : user.universityNames?.length ?
                user.universityNames.map((name: string) => ({
                  institution: name,
                  educationStartDate: '',
                  educationEndDate: '',
                  currentlyEnrolled: false,
                }))
              : [createEmptyEducation()],
            languages: user.languages?.length ? [...user.languages] : [''],
          });
        }
      } finally {
        setFetching(false);
      }
    };
    load();
  }, [user?.id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleWorkExperienceChange = (index: number, key: keyof WorkExperienceForm, value: string | boolean) => {
    const next = [...formData.workExperiences];
    next[index] = { ...next[index], [key]: value };
    setFormData({ ...formData, workExperiences: next });
  };

  const addWorkExperience = () => {
    if (formData.workExperiences.length >= 3) return;
    setFormData({ ...formData, workExperiences: [...formData.workExperiences, createEmptyWorkExperience()] });
  };

  const removeWorkExperience = (index: number) => {
    if (formData.workExperiences.length <= 1) return;
    setFormData({ ...formData, workExperiences: formData.workExperiences.filter((_, i) => i !== index) });
  };

  const handleEducationChange = (index: number, key: keyof EducationForm, value: string | boolean) => {
    const next = [...formData.educationEntries];
    next[index] = { ...next[index], [key]: value };
    setFormData({ ...formData, educationEntries: next });
  };

  const addEducation = () => {
    if (formData.educationEntries.length >= 3) return;
    setFormData({ ...formData, educationEntries: [...formData.educationEntries, createEmptyEducation()] });
  };

  const removeEducation = (index: number) => {
    if (formData.educationEntries.length <= 1) return;
    setFormData({ ...formData, educationEntries: formData.educationEntries.filter((_, i) => i !== index) });
  };

  const handleLanguageChange = (index: number, value: string) => {
    const next = [...formData.languages];
    next[index] = value;
    setFormData({ ...formData, languages: next });
  };

  const addLanguage = () => {
    if (formData.languages.length >= 10) return;
    setFormData({ ...formData, languages: [...formData.languages, ''] });
  };

  const removeLanguage = (index: number) => {
    if (formData.languages.length <= 1) return;
    setFormData({ ...formData, languages: formData.languages.filter((_, i) => i !== index) });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = useAuthStore.getState().token;
    if (!token) return;
    setLoading(true);
    try {
      const response = await authAPI.updateProfile({
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        phone: formData.phone.trim() || undefined,
        address: formData.address.trim() || undefined,
        birthday: formData.birthday || undefined,
        workExperiences: formData.workExperiences
          .filter(
            (item) =>
              item.companyName || item.workLocation || item.workStartDate || item.workEndDate || item.currentlyWorking
          )
          .map((item) => ({
            companyName: item.companyName,
            workLocation: item.workLocation,
            workStartDate: item.workStartDate,
            workEndDate: item.currentlyWorking ? 'Present' : item.workEndDate,
            currentlyWorking: item.currentlyWorking,
          })),
        educationEntries: formData.educationEntries
          .filter((row) => {
            const inst = row.institution.trim();
            if (!inst) return false;
            if (!row.educationStartDate) return false;
            if (row.currentlyEnrolled) return true;
            return Boolean(row.educationEndDate);
          })
          .map((row) => ({
            institution: row.institution.trim(),
            educationStartDate: row.educationStartDate,
            educationEndDate: row.currentlyEnrolled ? 'Present' : row.educationEndDate,
            currentlyEnrolled: row.currentlyEnrolled,
          })),
        languages: formData.languages.filter((l) => l.trim()).map((l) => l.trim()),
      });
      setAuth(token, response.user);
      toast.success('Profile updated');
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <Container maxWidth="md">
        <Typography>Loading profile...</Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="md">
      <Typography variant="h5" sx={{ mb: 3 }}>
        My Account
      </Typography>
      <Paper elevation={2} sx={{ p: 3 }}>
        <Box component="form" onSubmit={handleSubmit}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 2 }}>
            Email: {user?.email}
          </Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                required
                label="First Name"
                name="firstName"
                value={formData.firstName}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                required
                label="Last Name"
                name="lastName"
                value={formData.lastName}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField fullWidth label="Phone" name="phone" value={formData.phone} onChange={handleChange} />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address"
                name="address"
                multiline
                rows={2}
                value={formData.address}
                onChange={handleChange}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Birthday"
                name="birthday"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={formData.birthday}
                onChange={handleChange}
              />
            </Grid>

            <Grid item xs={12}>
              <Typography variant="subtitle1">Work Experience (up to 3)</Typography>
            </Grid>
            {formData.workExperiences.map((exp, index) => (
              <Grid item xs={12} key={`we-${index}`}>
                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 2 }}>
                  <Grid container spacing={2}>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Company Name"
                        value={exp.companyName}
                        onChange={(e) => handleWorkExperienceChange(index, 'companyName', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Work Location"
                        value={exp.workLocation}
                        onChange={(e) => handleWorkExperienceChange(index, 'workLocation', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Worked From"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                        value={exp.workStartDate}
                        onChange={(e) => handleWorkExperienceChange(index, 'workStartDate', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={exp.currentlyWorking}
                            onChange={(e) => handleWorkExperienceChange(index, 'currentlyWorking', e.target.checked)}
                          />
                        }
                        label="Currently Working Here"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Worked To"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                        value={exp.currentlyWorking ? '' : exp.workEndDate}
                        disabled={exp.currentlyWorking}
                        onChange={(e) => handleWorkExperienceChange(index, 'workEndDate', e.target.value)}
                      />
                    </Grid>
                    {formData.workExperiences.length > 1 && (
                      <Grid item xs={12}>
                        <Button size="small" color="error" variant="outlined" onClick={() => removeWorkExperience(index)}>
                          Remove
                        </Button>
                      </Grid>
                    )}
                  </Grid>
                </Box>
              </Grid>
            ))}
            {formData.workExperiences.length < 3 && (
              <Grid item xs={12}>
                <Button variant="outlined" size="small" onClick={addWorkExperience}>
                  Add another company
                </Button>
              </Grid>
            )}

            <Grid item xs={12}>
              <Typography variant="subtitle1">Education (up to 3)</Typography>
              <Typography variant="caption" color="text.secondary" display="block">
                Institution and dates are used on generated resumes. End date can be &quot;Present&quot; if still enrolled.
              </Typography>
            </Grid>
            {formData.educationEntries.map((edu, index) => (
              <Grid item xs={12} key={`edu-${index}`}>
                <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 2 }}>
                  <Grid container spacing={2}>
                    <Grid item xs={12}>
                      <TextField
                        fullWidth
                        label="Institution"
                        value={edu.institution}
                        onChange={(e) => handleEducationChange(index, 'institution', e.target.value)}
                        placeholder="e.g. University of Texas at Austin"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Started"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                        value={edu.educationStartDate}
                        onChange={(e) => handleEducationChange(index, 'educationStartDate', e.target.value)}
                      />
                    </Grid>
                    <Grid item xs={12}>
                      <FormControlLabel
                        control={
                          <Checkbox
                            checked={edu.currentlyEnrolled}
                            onChange={(e) => handleEducationChange(index, 'currentlyEnrolled', e.target.checked)}
                          />
                        }
                        label="Currently enrolled"
                      />
                    </Grid>
                    <Grid item xs={12} sm={6}>
                      <TextField
                        fullWidth
                        label="Ended"
                        type="date"
                        InputLabelProps={{ shrink: true }}
                        value={edu.currentlyEnrolled ? '' : edu.educationEndDate}
                        disabled={edu.currentlyEnrolled}
                        onChange={(e) => handleEducationChange(index, 'educationEndDate', e.target.value)}
                      />
                    </Grid>
                    {formData.educationEntries.length > 1 && (
                      <Grid item xs={12}>
                        <Button size="small" color="error" variant="outlined" onClick={() => removeEducation(index)}>
                          Remove
                        </Button>
                      </Grid>
                    )}
                  </Grid>
                </Box>
              </Grid>
            ))}
            {formData.educationEntries.length < 3 && (
              <Grid item xs={12}>
                <Button variant="outlined" size="small" onClick={addEducation}>
                  Add another school
                </Button>
              </Grid>
            )}

            <Grid item xs={12}>
              <Typography variant="subtitle1">Languages (optional)</Typography>
            </Grid>
            {formData.languages.map((lang, index) => (
              <Grid item xs={12} key={`lang-${index}`}>
                <TextField
                  fullWidth
                  size="small"
                  label={formData.languages.length > 1 ? `Language ${index + 1}` : 'Language'}
                  value={lang}
                  onChange={(e) => handleLanguageChange(index, e.target.value)}
                />
                {formData.languages.length > 1 && (
                  <Button size="small" color="error" sx={{ mt: 0.5 }} onClick={() => removeLanguage(index)}>
                    Remove
                  </Button>
                )}
              </Grid>
            ))}
            {formData.languages.length < 10 && (
              <Grid item xs={12}>
                <Button variant="outlined" size="small" onClick={addLanguage}>
                  Add another language
                </Button>
              </Grid>
            )}

            <Grid item xs={12}>
              <Button type="submit" variant="contained" disabled={loading}>
                {loading ? 'Saving...' : 'Save changes'}
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Paper>
    </Container>
  );
};

export default Account;
