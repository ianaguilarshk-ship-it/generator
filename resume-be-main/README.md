# Resume Generator Backend

This is a Node.js/Express backend for generating tailored resumes using OpenAI, storing them in PostgreSQL, and exporting styled DOCX files.

## Features
- Generate resumes based on job link and description
- Store resumes in PostgreSQL (TypeORM)
- Download resumes as styled DOCX files

## Setup

1. Clone the repo
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env` with your PostgreSQL and OpenAI credentials
4. Run database migrations (if needed)
5. Start the server:
   ```bash
   npm run dev
   ```

## API

### POST /generate-resume
- **Body:** `{ jobLink, jobDescription, userInfo }`
- **Returns:** JSON resume

### GET /resume/:id/docx
- **Returns:** Downloadable DOCX file

## License
MIT 

## Env

- OPENAI_API_KEY=
- DATABASE_URL=
- JWT_SECRET
