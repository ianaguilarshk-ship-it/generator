import { Router } from 'express';
import { authMiddleware } from '../middleware/auth.middleware';
import { isAdmin } from '../middleware/isAdmin.middleware';
import {
  listUsers,
  getUser,
  approveUser,
  updateUser,
  deleteUser,
  listResumes,
  getResume,
  updateResume,
  deleteResume,
} from '../controllers/admin.controller';

const router = Router();

router.use(authMiddleware, isAdmin);

router.get('/users', listUsers);
router.get('/users/:id', getUser);
router.post('/users/:id/approve', approveUser);
router.patch('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);

router.get('/resumes', listResumes);
router.get('/resumes/:id', getResume);
router.patch('/resumes/:id', updateResume);
router.delete('/resumes/:id', deleteResume);

export default router;
