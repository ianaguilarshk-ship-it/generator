import { useState } from 'react';
import { Container, Box, Typography, TextField, Button, Paper } from '@mui/material';
import { toast } from 'react-toastify';
import { resumeAPI } from '../services/api';

const AskQuestion = () => {
    const [resumeId, setResumeId] = useState('');
    const [question, setQuestion] = useState('');
    const [loading, setLoading] = useState(false);
    const [response, setResponse] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setResponse('');
        try {
            // TODO: Replace with your API call
            const response = await resumeAPI.askQuestion({
                resumeId: resumeId,
                question: question,
            });
            setResponse(response.answer);
            setLoading(false)
        } catch (error: any) {
            toast.error(error.message || 'Failed to get answer');
            setLoading(false);
        }
    };

    return (
        <Container maxWidth="sm" sx={{ mt: 6 }}>
            <Paper sx={{ p: 4 }}>
                <Typography variant="h5" gutterBottom>
                    Ask a Question
                </Typography>
                <Box component="form" onSubmit={handleSubmit}>
                    <TextField
                        label="Resume Id"
                        multiline
                        minRows={4}
                        rows={8}
                        fullWidth
                        value={resumeId}
                        onChange={(e) => setResumeId(e.target.value)}
                        margin="normal"
                    />
                    <TextField
                        label="Your Question"
                        multiline
                        minRows={2}
                        fullWidth
                        value={question}
                        onChange={(e) => setQuestion(e.target.value)}
                        margin="normal"
                        required
                    />
                    <Button
                        type="submit"
                        variant="contained"
                        color="primary"
                        disabled={loading || !question.trim()}
                        sx={{ mt: 2 }}
                        fullWidth
                    >
                        {loading ? 'Asking...' : 'Ask'}
                    </Button>
                </Box>
                {response && (
                    <Box sx={{ mt: 4 }}>
                        <Typography variant="subtitle1" color="text.secondary">
                            Response:
                        </Typography>
                        <Typography variant="body1">{response}</Typography>
                    </Box>
                )}
            </Paper>
        </Container>
    );
};

export default AskQuestion;
