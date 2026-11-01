import { useState } from 'react'
import { apiFetch } from '../api.ts'


function Resume() {

  const [error, setError] = useState('')
  const [locked, setLocked] = useState(false)

  async function downloadResume() {
    setLocked(true)
    try {
      const response = await apiFetch('/resume', { method: 'GET' })
      if (!response.ok) {
        setError('Could not download resume')
        return
      }

      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = objectUrl
      link.download = 'Gennady_Sytnik_Resume.pdf'
      link.click()
      URL.revokeObjectURL(objectUrl)
      setError('')
    } catch {
      setError('Could not reach the server')
    } finally {
      setLocked(false)
    }
  }
  
  return (
    <div>
      <div>
        <button type="button" className="resume-download" onClick={() => void downloadResume()} disabled={locked}>
          {locked ? 'Downloading...' : 'Download as PDF'}
          {locked ? <span className="spinner" aria-hidden="true" /> : null}
        </button>
        {error ? <p className="resume-error">{error}</p> : null}
      </div>
    <article className="resume">
      <h1>Gennady Sytnik</h1>
      <p className="resume-role">Software Engineer</p>
      <p className="resume-contact">
        <span className="resume-phone" data-resume-phone />
        <a href="mailto:gsytnik25@gmail.com">gsytnik25@gmail.com</a>
        <a href="https://gsytnik.com">gsytnik.com</a>
        <a href="https://www.linkedin.com/in/gsytnik">linkedin.com/in/gsytnik</a>
      </p>
      <p className="summary">
        Software Engineer with 4+ years of experience building and maintaining
        production software, infrastructure, test automation, and developer
        tooling. Professional experience with Python, TypeScript, C#, and full-stack 
        architecture. Takes ownership of complex engineering problems and translates 
        business requirements into reliable, maintainable technical solutions while 
        considering edge cases, tradeoffs, and future extensibility.
      </p>

      <section>
        <h2>Technical Skills</h2>
        <div className="skills">
          <p>
            <strong>Languages:</strong> Python, Go, TypeScript, JavaScript, C#, SQL
          </p>
          <p>
            <strong>Frameworks:</strong> Django, React
          </p>
          <p>
            <strong>Cloud &amp; Infrastructure:</strong> AWS, Pulumi, Neon, Fly
          </p>
          <p>
            <strong>Databases:</strong> PostgreSQL
          </p>
          <p>
            <strong>Tools &amp; CI/CD:</strong> Git, GitHub, GitHub Actions, AI,
            Cursor, VirtualBox
          </p>
        </div>
      </section>

      <section>
        <h2>Software Developer</h2>
        <p>
          <strong>TotalMed (formerly Travel Nurse Across America), 03/2025 – Current</strong>
        </p>
        <ul>
          <li>
            Led end-to-end development of key product features using Django,
            Python and TypeScript, including a department-transfer workflow
            spanning the web application, backend, database, and new API
            endpoints; worked with Product, Operations, and other stakeholders
            to define requirements, feature permissions, edge cases, and future
            extensibility.
          </li>
          <li>
            Owned a major platform upgrade from Django 4 to 5, Python 3.9 to
            3.13, PostgreSQL 13 to 17, and associated dependencies; coordinated
            extensive code changes and used AWS blue-green deployments to
            minimize production downtime to minutes.
          </li>
          <li>
            Developed scalable timesheet-import APIs for automated payroll
            processing, supporting partial successes and flagging unsuccessful
            or potentially risky records for review while designing for
            adaptation across client networks.
          </li>
          <li>
            Contributed to migrating the team’s infrastructure stack from
            ClickOps to Pulumi, converting AWS resources across production,
            staging, and web application environments while removing obsolete
            resources and improving infrastructure consistency.
          </li>
          <li>
            Reduced production database size from 120 GB to 30 GB (~75%) by
            automating cleanup of obsolete data across ~175M Django sessions,
            ~140M user events, and ~11M shifts; evaluated AWS database instance
            and pricing options to identify additional cost-saving
            opportunities.
          </li>
        </ul>
      </section>

      <section>
        <h2>Software Engineer in Test 1</h2>
        <p>
          <strong>Karl Storz, 01/2023 – 03/2025</strong>
        </p>
        <ul>
          <li>
            Developed and integrated reusable C# components for UI elements and
            microservices into the company’s shared test automation framework,
            enabling automated testing of medical imaging systems and
            functionality like camera control, illumination, image enhancement,
            and UI behavior.
          </li>
          <li>
            Developed dozens of automated tests using these framework components
            to validate UI functionality, microservice behavior, and
            interactions with connected medical hardware.
          </li>
          <li>
            Developed a tool to automate VM provisioning from internal software
            images, including image downloads and VirtualBox configuration, with
            configurable settings; adopted by the QA team to replace a lengthy
            manual setup process.
          </li>
          <li>
            Extended the build and artifact management tool to automatically
            retrieve release-candidate packages across multiple device
            components, allowing engineers to specify a build and components
            instead of manually locating packages across internal systems.
          </li>
          <li>
            Developed an automated build archival system retaining the 100 most
            recent and last stable Image1 S builds beyond the existing 7-day
            retention period, enabling historical testing and rollback when the
            official stable build was unavailable.
          </li>
        </ul>
      </section>

      <section>
        <h2>DevOps Technician</h2>
        <p>
          <strong>Karl Storz, 06/2022 – 01/2023</strong>
        </p>
        <ul>
          <li>
            Developed a build and artifact management tool integrating internal
            build systems and repositories, correlating inconsistent build and
            artifact identifiers to reliably locate packages for specific
            builds; added build indexing, diff analysis and repository
            navigation.
          </li>
          <li>
            Developed a test results analysis tool that converted XML results
            into structured text and CSV summaries, organizing failures by
            verdict and execution stage and enriching results with internal
            test-case data; automated report generation across 10+ test-farm
            stations.
          </li>
          <li>
            Supported automated test farm operations by diagnosing test
            failures, troubleshooting imaging systems and connected hardware and
            restoring test stations.
          </li>
        </ul>
      </section>

      <section>
        <h2>Education</h2>
        <p>
          <strong>Cal Poly State University</strong> — B.S. in Computer Science
          <br />
          Division I swimmer; former school record holder in the 100 back
        </p>
      </section>

      <section>
        <h2>Languages</h2>
        <p>English (native), Russian (native), Spanish (fluent)</p>
      </section>
    </article>
    </div>
  )
}

export default Resume
