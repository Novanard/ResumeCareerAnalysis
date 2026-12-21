import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { signOut } from '../lib/supabase'
import { ResumeUploadError, retryResumeParsing, uploadResume } from '../services/api'
import '../styles/resume-upload.css'

type FileStatus =
  | { type: 'idle'; message: string }
  | { type: 'valid'; message: string }
  | { type: 'error'; message: string }
  | { type: 'uploading'; message: string }

const acceptedExtensions = ['pdf', 'docx']
const maximumFileSize = 5 * 1024 * 1024

function ResumeUploadPage() {
  const accessToken = useOutletContext<string>()
  const navigate = useNavigate()
  const active = useRef(false)
  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [retryResumeId, setRetryResumeId] = useState<string | null>(null)
  const [status, setStatus] = useState<FileStatus>({
    type: 'idle',
    message: 'No file selected.',
  })

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    setRetryResumeId(null)

    if (!file) {
      setSelectedFile(null)
      setStatus({ type: 'idle', message: 'No file selected.' })
      return
    }

    const extension = file.name.split('.').pop()?.toLowerCase()

    if (!extension || !acceptedExtensions.includes(extension)) {
      setSelectedFile(null)
      setStatus({ type: 'error', message: 'Please select a PDF or DOCX file.' })
      event.target.value = ''
      return
    }

    if (file.size > maximumFileSize) {
      setSelectedFile(null)
      setStatus({ type: 'error', message: 'Resume file must be 5 MB or smaller.' })
      event.target.value = ''
      return
    }

    setSelectedFile(file)
    setStatus({ type: 'valid', message: `${file.name} is ready.` })
  }

  async function handleUpload() {
    if (!selectedFile || status.type === 'uploading') return

    setStatus({ type: 'uploading', message: 'Uploading and processing your resume. Your draft will open when ready...' })

    try {
      const resume = retryResumeId
        ? await retryResumeParsing(retryResumeId, accessToken)
        : await uploadResume(selectedFile, accessToken)
      if (resume.processing_status === 'parsed') {
        // Parsing may finish after the candidate has left the upload page.
        if (active.current) navigate('/profile')
        return
      }
      setRetryResumeId(resume.id)
      setStatus({ type: 'error', message: 'Resume stored. Retry profile generation when it is available.' })
    } catch (error) {
      if (error instanceof ResumeUploadError && error.retryResumeId) setRetryResumeId(error.retryResumeId)
      setStatus({
        type: 'error',
        message: error instanceof Error ? error.message : 'Unable to upload resume.',
      })
    }
  }

  return (
    <div className="app-shell">
      <header className="site-header">
        <span className="brand">Career Profile</span>
        <div className="header-actions">
          <button className="header-link" type="button" onClick={() => navigate('/profile')}>
            View private draft
          </button>
          <button className="header-link" type="button" onClick={signOut}>
            Sign out
          </button>
        </div>
      </header>

      <main className="upload-page">
        <p className="eyebrow">Resume analysis</p>
        <h1>Upload your resume</h1>
        <p className="upload-introduction">
          Choose your resume to begin building your candidate profile.
        </p>

        <section className="upload-card" aria-labelledby="resume-file-title">
          <h2 id="resume-file-title">Resume file</h2>
          <p>Supported formats: PDF and DOCX, up to 5 MB.</p>

          <label className="file-label" htmlFor="resume-file">Choose a file</label>
          <input
            id="resume-file"
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            disabled={status.type === 'uploading'}
            onChange={handleFileChange}
          />

          <p className={`file-status file-status-${status.type}`} role="status">
            {status.message}
          </p>

          <button
            className="primary-button"
            type="button"
            disabled={
              !selectedFile ||
              status.type === 'uploading'
            }
            onClick={handleUpload}
          >
            {status.type === 'uploading' ? 'Processing resume...' : retryResumeId ? 'Retry profile generation' : 'Upload resume'}
          </button>
        </section>
      </main>
    </div>
  )
}

export default ResumeUploadPage
