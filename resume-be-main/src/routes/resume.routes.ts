import { Router } from 'express';
import { generateResume, generateResume1, getResumeDocx, getResumes, downloadFile, deleteResume, askQuestion } from '../controllers/resume.controller';
import { authMiddleware } from '../middleware/auth.middleware';

const router = Router();

router.post('/generate-resume', authMiddleware, generateResume);
router.post('/generate-resume-1', authMiddleware, generateResume1);
router.get('/resume/:id/docx', authMiddleware, getResumeDocx);
router.get('/list', authMiddleware, getResumes);
router.get('/:id/download/:type', authMiddleware, downloadFile);
router.delete('/:id', authMiddleware, deleteResume);
router.post('/ask-question', authMiddleware, askQuestion);

export default router; 