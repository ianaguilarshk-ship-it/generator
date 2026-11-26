import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import { DataGrid, GridColDef, GridRenderCellParams } from '@mui/x-data-grid';
import { toast } from 'react-toastify';
import { adminAPI } from '../services/api';
import { useAuthStore } from '../store/authStore';

type AdminUser = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string;
  address?: string;
  birthday?: string;
  role: 'user' | 'admin';
  allowed: boolean;
  createdAt: string;
  updatedAt: string;
  workExperiences?: {
    companyName: string;
    workLocation?: string;
    workStartDate: string;
    workEndDate: string;
  }[];
  educationEntries?: {
    institution: string;
    educationStartDate: string;
    educationEndDate: string;
  }[];
  languages?: string[];
};

type EditForm = {
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  address: string;
  birthday: string;
  role: 'user' | 'admin';
  allowed: boolean;
  password: string;
};

const emptyEditForm: EditForm = {
  email: '',
  firstName: '',
  lastName: '',
  phone: '',
  address: '',
  birthday: '',
  role: 'user',
  allowed: false,
  password: '',
};

const formatDate = (value?: string) => {
  if (!value) return '';
  return String(value).slice(0, 10);
};

const AdminUsers = () => {
  const currentUser = useAuthStore((state) => state.user);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [editForm, setEditForm] = useState<EditForm>(emptyEditForm);
  const [saving, setSaving] = useState(false);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await adminAPI.listUsers();
      setUsers(data.users || []);
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const openEdit = (user: AdminUser) => {
    setSelectedUser(user);
    setEditForm({
      email: user.email || '',
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      address: user.address || '',
      birthday: formatDate(user.birthday),
      role: user.role || 'user',
      allowed: Boolean(user.allowed),
      password: '',
    });
    setEditOpen(true);
  };

  const handleApprove = async (id: string) => {
    try {
      await adminAPI.approveUser(id);
      toast.success('User approved');
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to approve user');
    }
  };

  const handleDelete = async (user: AdminUser) => {
    if (user.id === currentUser?.id) {
      toast.error('Cannot delete your own account');
      return;
    }
    if (!window.confirm(`Delete user ${user.email}? This cannot be undone.`)) return;
    try {
      await adminAPI.deleteUser(user.id);
      toast.success('User deleted');
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to delete user');
    }
  };

  const handleSave = async () => {
    if (!selectedUser) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        email: editForm.email.trim(),
        firstName: editForm.firstName.trim(),
        lastName: editForm.lastName.trim(),
        phone: editForm.phone.trim() || undefined,
        address: editForm.address.trim() || undefined,
        birthday: editForm.birthday || undefined,
        role: editForm.role,
        allowed: editForm.allowed,
      };
      if (editForm.password.trim()) {
        payload.password = editForm.password;
      }
      await adminAPI.updateUser(selectedUser.id, payload);
      toast.success('User updated');
      setEditOpen(false);
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Failed to update user');
    } finally {
      setSaving(false);
    }
  };

  const columns: GridColDef[] = [
    {
      field: 'name',
      headerName: 'Name',
      flex: 1,
      minWidth: 140,
      valueGetter: (params) => `${params.row.firstName || ''} ${params.row.lastName || ''}`.trim(),
    },
    { field: 'email', headerName: 'Email', flex: 1.2, minWidth: 180 },
    { field: 'phone', headerName: 'Phone', width: 130 },
    {
      field: 'role',
      headerName: 'Role',
      width: 100,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          size="small"
          label={params.value}
          color={params.value === 'admin' ? 'secondary' : 'default'}
        />
      ),
    },
    {
      field: 'allowed',
      headerName: 'Status',
      width: 130,
      renderCell: (params: GridRenderCellParams) => (
        <Chip
          size="small"
          label={params.value ? 'Approved' : 'Pending'}
          color={params.value ? 'success' : 'warning'}
        />
      ),
    },
    {
      field: 'createdAt',
      headerName: 'Registered',
      width: 120,
      valueGetter: (params) => formatDate(params.row.createdAt),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 280,
      sortable: false,
      filterable: false,
      renderCell: (params: GridRenderCellParams<AdminUser>) => {
        const user = params.row;
        return (
          <Box sx={{ display: 'flex', gap: 1 }}>
            {!user.allowed && (
              <Button size="small" variant="contained" color="success" onClick={() => handleApprove(user.id)}>
                Accept
              </Button>
            )}
            <Button size="small" variant="outlined" onClick={() => openEdit(user)}>
              Edit
            </Button>
            <Button
              size="small"
              variant="outlined"
              color="error"
              disabled={user.id === currentUser?.id}
              onClick={() => handleDelete(user)}
            >
              Delete
            </Button>
          </Box>
        );
      },
    },
  ];

  return (
    <Container maxWidth="xl">
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" gutterBottom>
          Admin — User Management
        </Typography>
        <Typography color="text.secondary">
          Review registration requests, edit user details, and remove accounts.
        </Typography>
      </Box>

      <Paper sx={{ height: 620, width: '100%', p: 1 }}>
        <DataGrid
          rows={users}
          columns={columns}
          loading={loading}
          getRowId={(row) => row.id}
          pageSizeOptions={[10, 25, 50]}
          initialState={{
            pagination: { paginationModel: { pageSize: 10, page: 0 } },
          }}
          disableRowSelectionOnClick
        />
      </Paper>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="First Name"
                value={editForm.firstName}
                onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Last Name"
                value={editForm.lastName}
                onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Email"
                value={editForm.email}
                onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Phone"
                value={editForm.phone}
                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Birthday"
                type="date"
                InputLabelProps={{ shrink: true }}
                value={editForm.birthday}
                onChange={(e) => setEditForm({ ...editForm, birthday: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address"
                multiline
                rows={2}
                value={editForm.address}
                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel id="role-label">Role</InputLabel>
                <Select
                  labelId="role-label"
                  label="Role"
                  value={editForm.role}
                  onChange={(e) =>
                    setEditForm({ ...editForm, role: e.target.value as 'user' | 'admin' })
                  }
                >
                  <MenuItem value="user">User</MenuItem>
                  <MenuItem value="admin">Admin</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControlLabel
                control={
                  <Switch
                    checked={editForm.allowed}
                    onChange={(e) => setEditForm({ ...editForm, allowed: e.target.checked })}
                  />
                }
                label={editForm.allowed ? 'Approved' : 'Pending'}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                type="password"
                label="New Password (optional)"
                value={editForm.password}
                onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                helperText="Leave blank to keep the current password"
              />
            </Grid>
            {selectedUser && (
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary" component="div">
                  Work experiences: {selectedUser.workExperiences?.length || 0} · Education:{' '}
                  {selectedUser.educationEntries?.length || 0} · Languages:{' '}
                  {(selectedUser.languages || []).join(', ') || '—'}
                </Typography>
              </Grid>
            )}
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving}>
            {saving ? 'Saving...' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
};

export default AdminUsers;
