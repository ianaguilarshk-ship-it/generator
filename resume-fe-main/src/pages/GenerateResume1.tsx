import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  TextField,
  Button,
  Paper,
  CircularProgress,
} from '@mui/material';
import { toast } from 'react-toastify';

import { resumeAPI } from '../services/api';

const GenerateResume1 = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    jobLink: '',
    jobDescription: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      await resumeAPI.generateResume1(formData);
      toast.success('Resume generated successfully!');
      navigate('/');
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to generate resume');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Container maxWidth="md" sx={{ mt: 4, mb: 4 }}>
      <Paper sx={{ p: 4 }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Generate Resume 1
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          AI will automatically pick 3 small-scale companies similar to the job description,
          then build your resume with 3 work experiences (company 1, company 2, company 3) starting
          after your university graduation. Your profile universities and education dates are kept
          unchanged.
        </Typography>
        <Box component="form" onSubmit={handleSubmit}>
          <TextField
            fullWidth
            required
            label="Job Link"
            name="jobLink"
            value={formData.jobLink}
            onChange={handleChange}
            margin="normal"
            placeholder="https://example.com/job-posting"
          />
          <TextField
            fullWidth
            required
            label="Job Description"
            name="jobDescription"
            value={formData.jobDescription}
            onChange={handleChange}
            margin="normal"
            multiline
            rows={6}
            placeholder="Paste the job description here..."
          />
          <Box sx={{ mt: 3, display: 'flex', gap: 2 }}>
            <Button
              variant="outlined"
              onClick={() => navigate('/')}
              disabled={loading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={loading}
              sx={{ minWidth: 120 }}
            >
              {loading ? (
                <CircularProgress size={24} color="inherit" />
              ) : (
                'Generate Resume'
              )}
            </Button>
          </Box>
        </Box>
      </Paper>
    </Container>
  );
};

export default GenerateResume1;
