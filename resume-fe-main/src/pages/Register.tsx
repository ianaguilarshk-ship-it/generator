import { useState } from 'react';
import { useNavigate, Link as RouterLink } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Link,
  Paper,
  Grid,
  Checkbox,
  FormControlLabel,
} from '@mui/material';
import { toast } from 'react-toastify';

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

const Register = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    birthday: '',
    workExperiences: [createEmptyWorkExperience()],
    educationEntries: [createEmptyEducation()],
    languages: [''],
    body: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleWorkExperienceChange = (
    index: number,
    key: keyof WorkExperienceForm,
    value: string | boolean
  ) => {
    const nextExperiences = [...formData.workExperiences];
    nextExperiences[index] = {
      ...nextExperiences[index],
      [key]: value,
    };

    setFormData({
      ...formData,
      workExperiences: nextExperiences,
    });
  };

  const addWorkExperience = () => {
    if (formData.workExperiences.length >= 3) return;
    setFormData({
      ...formData,
      workExperiences: [...formData.workExperiences, createEmptyWorkExperience()],
    });
  };

  const removeWorkExperience = (index: number) => {
    if (formData.workExperiences.length <= 1) return;
    const nextExperiences = formData.workExperiences.filter((_, i) => i !== index);
    setFormData({
      ...formData,
      workExperiences: nextExperiences,
    });
  };

  const handleEducationChange = (index: number, key: keyof EducationForm, value: string | boolean) => {
    const next = [...formData.educationEntries];
    next[index] = { ...next[index], [key]: value };
    setFormData({ ...formData, educationEntries: next });
  };

  const addEducation = () => {
    if (formData.educationEntries.length >= 3) return;
    setFormData({
      ...formData,
      educationEntries: [...formData.educationEntries, createEmptyEducation()],
    });
  };

  const removeEducation = (index: number) => {
    if (formData.educationEntries.length <= 1) return;
    setFormData({
      ...formData,
      educationEntries: formData.educationEntries.filter((_, i) => i !== index),
    });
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
    const next = formData.languages.filter((_, i) => i !== index);
    setFormData({ ...formData, languages: next });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await authAPI.register({
        ...formData,
        workExperiences: formData.workExperiences.filter(
          (item) => item.companyName || item.workLocation || item.workStartDate || item.workEndDate || item.currentlyWorking
        ).map((item) => ({
          companyName: item.companyName,
          workLocation: item.workLocation,
          workStartDate: item.workStartDate,
          workEndDate: item.currentlyWorking ? 'Present' : item.workEndDate,
          currentlyWorking: item.currentlyWorking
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
        languages: formData.languages.filter((lang) => lang.trim()).map((lang) => lang.trim()),
      });
      toast.success('Registration submitted. Please wait for admin approval before signing in.');
      navigate('/login');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container component="main" maxWidth="xs">
      <Box
        sx={{
          marginTop: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        <Paper
          elevation={3}
          sx={{
            padding: 4,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            width: '100%',
          }}
        >
          <Typography component="h1" variant="h5">
            Sign up
          </Typography>
          <Box component="form" onSubmit={handleSubmit} sx={{ mt: 3 }}>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  id="firstName"
                  label="First Name"
                  name="firstName"
                  autoComplete="given-name"
                  value={formData.firstName}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField
                  required
                  fullWidth
                  id="lastName"
                  label="Last Name"
                  name="lastName"
                  autoComplete="family-name"
                  value={formData.lastName}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  id="email"
                  label="Email Address"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  required
                  fullWidth
                  name="password"
                  label="Password"
                  type="password"
                  id="password"
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  id="phone"
                  label="Phone Number"
                  name="phone"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  id="address"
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
                  id="birthday"
                  label="Birthday"
                  name="birthday"
                  type="date"
                  InputLabelProps={{ shrink: true }}
                  value={formData.birthday}
                  onChange={handleChange}
                />
              </Grid>
              <Grid item xs={12}>
                <Typography variant="subtitle1">Work Experience (up to 3 companies)</Typography>
              </Grid>
              {formData.workExperiences.map((experience, index) => (
                <Grid item xs={12} key={`work-experience-${index}`}>
                  <Box sx={{ border: '1px solid #ddd', borderRadius: 1, p: 2 }}>
                    <Typography variant="body2" sx={{ mb: 1 }}>
                      Company {index + 1}
                    </Typography>
                    <Grid container spacing={2}>
                      <Grid item xs={12}>
                        <TextField
                          fullWidth
                          label="Company Name"
                          value={experience.companyName}
                          onChange={(e) => handleWorkExperienceChange(index, 'companyName', e.target.value)}
                        />
                      </Grid>
                      <Grid item xs={12}>
                        <TextField
                          fullWidth
                          label="Work Location"
                          value={experience.workLocation}
                          onChange={(e) => handleWorkExperienceChange(index, 'workLocation', e.target.value)}
                        />
                      </Grid>
                      <Grid item xs={12} sm={6}>
                        <TextField
                          fullWidth
                          label="Worked From"
                          type="date"
                          InputLabelProps={{ shrink: true }}
                          value={experience.workStartDate}
                          onChange={(e) => handleWorkExperienceChange(index, 'workStartDate', e.target.value)}
                        />
                      </Grid>
                      <Grid item xs={12}>
                        <FormControlLabel
                          control={
                            <Checkbox
                              checked={experience.currentlyWorking}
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
                          value={experience.currentlyWorking ? '' : experience.workEndDate}
                          disabled={experience.currentlyWorking}
                          onChange={(e) => handleWorkExperienceChange(index, 'workEndDate', e.target.value)}
                        />
                      </Grid>
                      {formData.workExperiences.length > 1 && (
                        <Grid item xs={12}>
                          <Button
                            color="error"
                            variant="outlined"
                            onClick={() => removeWorkExperience(index)}
                          >
                            Remove This Company
                          </Button>
                        </Grid>
                      )}
                    </Grid>
                  </Box>
                </Grid>
              ))}
              {formData.workExperiences.length < 3 && (
                <Grid item xs={12}>
                  <Button variant="outlined" onClick={addWorkExperience}>
                    Add Another Company
                  </Button>
                </Grid>
              )}
              <Grid item xs={12}>
                <Typography variant="subtitle1">Education (up to 3)</Typography>
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Add institution and start/end dates so resumes use your real education timeline (not guessed dates).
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
                          <Button
                            size="small"
                            color="error"
                            variant="outlined"
                            onClick={() => removeEducation(index)}
                          >
                            Remove this school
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
                <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                  Add languages you speak, e.g. English, Spanish, Chinese
                </Typography>
              </Grid>
              {formData.languages.map((lang, index) => (
                <Grid item xs={12} key={`language-${index}`}>
                  <TextField
                    fullWidth
                    size="small"
                    label={formData.languages.length > 1 ? `Language ${index + 1}` : 'Language'}
                    value={lang}
                    onChange={(e) => handleLanguageChange(index, e.target.value)}
                    placeholder="e.g. English, Spanish, Chinese"
                  />
                  {formData.languages.length > 1 && (
                    <Button
                      size="small"
                      color="error"
                      sx={{ mt: 0.5 }}
                      onClick={() => removeLanguage(index)}
                    >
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
                <TextField
                  fullWidth
                  id="body"
                  label="About Me"
                  name="body"
                  multiline
                  rows={4}
                  value={formData.body}
                  onChange={handleChange}
                />
              </Grid>
            </Grid>
            <Button
              type="submit"
              fullWidth
              variant="contained"
              sx={{ mt: 3, mb: 2 }}
              disabled={loading}
            >
              {loading ? 'Signing up...' : 'Sign Up'}
            </Button>
            <Box sx={{ textAlign: 'center' }}>
              <Link component={RouterLink} to="/login" variant="body2">
                Already have an account? Sign in
              </Link>
            </Box>
          </Box>
        </Paper>
      </Box>
    </Container>
  );
};

export default Register; 