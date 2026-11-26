import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Paper,
  TextField,
  Typography,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { Search as SearchIcon } from '@mui/icons-material';
import { toast } from 'react-toastify';
import { adminAPI } from '../services/api';

const PAGE_SIZE = 25;

type DbResume = {
  id: string;
  jobLink: string;
  jobDescription: string;
  docxFileName: string;
  descriptionFileName: string;
  createdAt: string;
  userId?: string;
  userEmail?: string;
  userName?: string;
};

type EditForm = {
  jobLink: string;
  jobDescription: string;
  docxFileName: string;
  descriptionFileName: string;
  userId: string;
};

const ResumesPage = () => {
  const [resumes, setResumes] = useState<DbResume[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<DbResume | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [jobLinkInput, setJobLinkInput] = useState('');
  const [userFilter, setUserFilter] = useState('');
  const [jobLinkFilter, setJobLinkFilter] = useState('');
  const [form, setForm] = useState<EditForm>({
    jobLink: '',
    jobDescription: '',
    docxFileName: '',
    descriptionFileName: '',
    userId: '',
  });

  const fetchResumes = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminAPI.listResumes({
        page: page + 1,
        limit: PAGE_SIZE,
        user: userFilter,
        jobLink: jobLinkFilter,
      });
      setResumes(data.resumes || []);
      setTotal(data.pagination?.total ?? 0);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to load resumes');
    } finally {
      setLoading(false);
    }
  }, [page, userFilter, jobLinkFilter]);

  useEffect(() => {
    fetchResumes();
  }, [fetchResumes]);

  const handleSearch = () => {
    setPage(0);
    setUserFilter(userInput.trim());
    setJobLinkFilter(jobLinkInput.trim());
  };

  const handleClearSearch = () => {
    setUserInput('');
    setJobLinkInput('');
    setUserFilter('');
    setJobLinkFilter('');
    setPage(0);
  };

  const openEdit = (resume: DbResume) => {
    setSelected(resume);
    setForm({
      jobLink: resume.jobLink || '',
      jobDescription: resume.jobDescription || '',
      docxFileName: resume.docxFileName || '',
      descriptionFileName: resume.descriptionFileName || '',
      userId: resume.userId || '',
    });
    setOpen(true);
  };

  const handleDelete = async (resume: DbResume) => {
    if (!window.confirm(`Delete resume ${resume.id}?`)) return;
    try {
      await adminAPI.deleteResume(resume.id);
      toast.success('Resume deleted');
      fetchResumes();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Delete failed');
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      await adminAPI.updateResume(selected.id, {
        jobLink: form.jobLink.trim(),
        jobDescription: form.jobDescription,
        docxFileName: form.docxFileName.trim(),
        descriptionFileName: form.descriptionFileName.trim(),
        userId: form.userId.trim() || undefined,
      });
      toast.success('Resume updated');
      setOpen(false);
      fetchResumes();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Update failed');
    } finally {
      setSaving(false);
    }
  };

  const columns: GridColDef[] = [
    {
      field: 'userEmail',
      headerName: 'User',
      flex: 1,
      minWidth: 180,
      valueGetter: (params) => params.row.userEmail || params.row.userName || params.row.userId || '—',
    },
    { field: 'jobLink', headerName: 'Job Link', flex: 1.2, minWidth: 180 },
    {
      field: 'jobDescription',
      headerName: 'Description',
      flex: 1.5,
      minWidth: 200,
      valueGetter: (params) => {
        const text = params.row.jobDescription || '';
        return text.length > 80 ? `${text.slice(0, 80)}...` : text;
      },
    },
    { field: 'docxFileName', headerName: 'DOCX', width: 140 },
    {
      field: 'createdAt',
      headerName: 'Created',
      width: 120,
      valueGetter: (params) => String(params.row.createdAt || '').slice(0, 10),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 180,
      sortable: false,
      filterable: false,
      renderCell: (params: GridRenderCellParams) => (
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button size="small" variant="outlined" onClick={() => openEdit(params.row)}>
            Edit
          </Button>
          <Button size="small" color="error" variant="outlined" onClick={() => handleDelete(params.row)}>
            Delete
          </Button>
        </Box>
      ),
    },
  ];

  return (
    <Box>
      <Typography variant="h4" gutterBottom>
        Resumes
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        Browse and manage resume records (25 per page).
      </Typography>

      <Paper sx={{ p: 2, mb: 2 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              size="small"
              label="Search by user"
              placeholder="Email or name"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
              }}
            />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField
              fullWidth
              size="small"
              label="Search by job link"
              placeholder="Job link"
              value={jobLinkInput}
              onChange={(e) => setJobLinkInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSearch();
              }}
            />
          </Grid>
          <Grid item xs={12} sm={4}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="contained" startIcon={<SearchIcon />} onClick={handleSearch}>
                Search
              </Button>
              <Button variant="outlined" onClick={handleClearSearch}>
                Clear
              </Button>
            </Box>
          </Grid>
        </Grid>
      </Paper>

      <Paper sx={{ height: 620, width: '100%' }}>
        <DataGrid
          rows={resumes}
          columns={columns}
          loading={loading}
          getRowId={(row) => row.id}
          paginationMode="server"
          rowCount={total}
          paginationModel={{ page, pageSize: PAGE_SIZE }}
          pageSizeOptions={[PAGE_SIZE]}
          onPaginationModelChange={(model) => setPage(model.page)}
          disableRowSelectionOnClick
        />
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Edit Resume</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Job Link"
                value={form.jobLink}
                onChange={(e) => setForm({ ...form, jobLink: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Job Description"
                multiline
                minRows={6}
                value={form.jobDescription}
                onChange={(e) => setForm({ ...form, jobDescription: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="DOCX File Name"
                value={form.docxFileName}
                onChange={(e) => setForm({ ...form, docxFileName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Description File Name"
                value={form.descriptionFileName}
                onChange={(e) => setForm({ ...form, descriptionFileName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="User ID"
                value={form.userId}
                onChange={(e) => setForm({ ...form, userId: e.target.value })}
                helperText="UUID of the owning user"
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default ResumesPage;
