import { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Chip,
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
import { useAuthStore } from '../services/authStore';

type DbUser = {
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

const UsersPage = () => {
  const currentUser = useAuthStore((s) => s.user);
  const [users, setUsers] = useState<DbUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<DbUser | null>(null);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<EditForm>({
    email: '',
    firstName: '',
    lastName: '',
    phone: '',
    address: '',
    birthday: '',
    role: 'user',
    allowed: false,
    password: '',
  });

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

  const openEdit = (user: DbUser) => {
    setSelected(user);
    setForm({
      email: user.email || '',
      firstName: user.firstName || '',
      lastName: user.lastName || '',
      phone: user.phone || '',
      address: user.address || '',
      birthday: user.birthday ? String(user.birthday).slice(0, 10) : '',
      role: user.role,
      allowed: Boolean(user.allowed),
      password: '',
    });
    setOpen(true);
  };

  const handleApprove = async (id: string) => {
    try {
      await adminAPI.approveUser(id);
      toast.success('User approved');
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Approve failed');
    }
  };

  const handleDelete = async (user: DbUser) => {
    if (user.id === currentUser?.id) {
      toast.error('Cannot delete your own account');
      return;
    }
    if (!window.confirm(`Delete ${user.email}?`)) return;
    try {
      await adminAPI.deleteUser(user.id);
      toast.success('User deleted');
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Delete failed');
    }
  };

  const handleSave = async () => {
    if (!selected) return;
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        email: form.email.trim(),
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phone: form.phone.trim() || undefined,
        address: form.address.trim() || undefined,
        birthday: form.birthday || undefined,
        role: form.role,
        allowed: form.allowed,
      };
      if (form.password.trim()) payload.password = form.password;
      await adminAPI.updateUser(selected.id, payload);
      toast.success('User updated');
      setOpen(false);
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.error || 'Update failed');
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
        <Chip size="small" label={params.value} color={params.value === 'admin' ? 'secondary' : 'default'} />
      ),
    },
    {
      field: 'allowed',
      headerName: 'Status',
      width: 120,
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
      headerName: 'Created',
      width: 120,
      valueGetter: (params) => String(params.row.createdAt || '').slice(0, 10),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 280,
      sortable: false,
      filterable: false,
      renderCell: (params: GridRenderCellParams) => {
        const user = params.row as DbUser;
        return (
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
            {!user.allowed && (
              <Button size="small" color="success" variant="contained" onClick={() => handleApprove(user.id)}>
                Accept
              </Button>
            )}
            <Button size="small" variant="outlined" onClick={() => openEdit(user)}>
              Edit
            </Button>
            <Button
              size="small"
              color="error"
              variant="outlined"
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
    <Box>
      <Typography variant="h4" gutterBottom>
        Users
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 2 }}>
        View, approve, edit, and delete user records.
      </Typography>
      <Paper sx={{ height: 620, width: '100%' }}>
        <DataGrid
          rows={users}
          columns={columns}
          loading={loading}
          getRowId={(row) => row.id}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          pageSizeOptions={[10, 25, 50]}
          disableRowSelectionOnClick
        />
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit User</DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="First Name"
                value={form.firstName}
                onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Last Name"
                value={form.lastName}
                onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                label="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                type="date"
                label="Birthday"
                InputLabelProps={{ shrink: true }}
                value={form.birthday}
                onChange={(e) => setForm({ ...form, birthday: e.target.value })}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Address"
                multiline
                rows={2}
                value={form.address}
                onChange={(e) => setForm({ ...form, address: e.target.value })}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel id="role-label">Role</InputLabel>
                <Select
                  labelId="role-label"
                  label="Role"
                  value={form.role}
                  onChange={(e) => setForm({ ...form, role: e.target.value as 'user' | 'admin' })}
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
                    checked={form.allowed}
                    onChange={(e) => setForm({ ...form, allowed: e.target.checked })}
                  />
                }
                label={form.allowed ? 'Approved' : 'Pending'}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                type="password"
                label="New Password (optional)"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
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

export default UsersPage;
