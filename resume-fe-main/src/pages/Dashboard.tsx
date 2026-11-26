import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Container,
  Box,
  Typography,
  Button,
  Paper,
  TextField,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  CircularProgress,
  Link,
} from '@mui/material';
import {
  Add as AddIcon,
  Download as DownloadIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { toast } from 'react-toastify';

import { useAuthStore } from '../store/authStore';
import { resumeAPI } from '../services/api';

interface Resume {
  id: string;
  jobLink: string;
  jobDescription: string;
  docxFileName: string;
  descriptionFileName: string;
  createdAt: string;
}

function buildDownloadFileName(searchKeyword: string, type: 'docx' | 'description'): string | null {
  const base = searchKeyword.trim();
  if (!base) return null;

  const safeName = base
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/\s+/g, '_')
    .slice(0, 100);

  if (!safeName) return null;

  return type === 'docx' ? `${safeName}.docx` : `${safeName}.txt`;
}

function formatJobLinkHref(jobLink: string): string {
  const trimmed = jobLink.trim();
  if (!trimmed) return '#';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit] = useState(10);
  const [total, setTotal] = useState(0);
  const [sortBy, setSortBy] = useState('createdAt');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('DESC');

  const fetchResumes = async () => {
    setLoading(true);
    try {
      const response = await resumeAPI.getResumes({
        page,
        limit,
        search: appliedSearch,
        sortBy,
        sortOrder,
      });
      setResumes(response.data);
      setTotal(response.pagination.total);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to fetch resumes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResumes();
  }, [page, limit, appliedSearch, sortBy, sortOrder]);

  const handleSearch = () => {
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch();
    }
  };

  const handleDownload = async (id: string, type: 'docx' | 'description') => {
    try {
      const blob = await resumeAPI.downloadResume(id, type);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const resume = resumes.find(r => r.id === id);
      const searchFileName = buildDownloadFileName(appliedSearch, type);

      if (searchFileName) {
        a.download = searchFileName;
      } else if (resume) {
        a.download = type === 'docx' ? resume.docxFileName : resume.descriptionFileName;
      } else {
        a.download = type === 'docx' ? `${user?.firstName}-resume-${Date.now()}.docx` : `${user?.firstName}-description-${Date.now()}.txt`;
      }

      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to download file');
    }
  };

  return (
    <Container maxWidth="lg" sx={{ mt: 4, mb: 4 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 4 }}>
        <Typography variant="h4" component="h1">
          Welcome, {user?.firstName}!
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => navigate('/generate')}
        >
          Generate New Resume
        </Button>
      </Box>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, mb: 2 }}>
          <TextField
            fullWidth
            label="Search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            onKeyDown={handleSearchKeyDown}
            placeholder="Press Enter or Search to query resumes"
            InputProps={{
              startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />,
            }}
          />
          <Button
            variant="contained"
            onClick={handleSearch}
            disabled={loading}
            startIcon={loading ? <CircularProgress size={20} color="inherit" /> : <SearchIcon />}
            sx={{ minWidth: 120, alignSelf: 'stretch' }}
          >
            Search
          </Button>
          <FormControl sx={{ minWidth: 120 }}>
            <InputLabel>Sort By</InputLabel>
            <Select
              value={sortBy}
              label="Sort By"
              onChange={(e) => setSortBy(e.target.value)}
            >
              <MenuItem value="createdAt">Date</MenuItem>
              <MenuItem value="jobLink">Job Link</MenuItem>
            </Select>
          </FormControl>
          <FormControl sx={{ minWidth: 120 }}>
            <InputLabel>Order</InputLabel>
            <Select
              value={sortOrder}
              label="Order"
              onChange={(e) => setSortOrder(e.target.value as 'ASC' | 'DESC')}
            >
              <MenuItem value="ASC">Ascending</MenuItem>
              <MenuItem value="DESC">Descending</MenuItem>
            </Select>
          </FormControl>
        </Box>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress />
          </Box>
        ) : resumes.map((resume) => (
          <Paper
            key={resume.id}
            sx={{
              p: 2,
              mb: 2,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Box>
              <Typography variant="h6" gutterBottom>
                {resume.id}
              </Typography>
              <Link
                href={formatJobLinkHref(resume.jobLink)}
                target="_blank"
                rel="noopener noreferrer"
                variant="h6"
                underline="hover"
                sx={{ display: 'block', wordBreak: 'break-all' }}
              >
                {resume.jobLink}
              </Link>
              <Typography variant="body2" color="text.secondary" gutterBottom>
                Created: {new Date(resume.createdAt).toLocaleDateString()}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Files: {resume.docxFileName}, {resume.descriptionFileName}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadIcon />}
                onClick={() => handleDownload(resume.id, 'docx')}
              >
                Resume
              </Button>
              <Button
                variant="outlined"
                size="small"
                startIcon={<DownloadIcon />}
                onClick={() => handleDownload(resume.id, 'description')}
              >
                Description
              </Button>
            </Box>
          </Paper>
        ))}

        <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2 }}>
          <Button
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
            sx={{ mr: 1 }}
          >
            Previous
          </Button>
          <Typography sx={{ mx: 2, alignSelf: 'center' }}>
            Page {page} of {Math.ceil(total / limit)}
          </Typography>
          <Button
            disabled={page >= Math.ceil(total / limit)}
            onClick={() => setPage(page + 1)}
            sx={{ ml: 1 }}
          >
            Next
          </Button>
        </Box>
      </Paper>
    </Container>
  );
};

export default Dashboard; 