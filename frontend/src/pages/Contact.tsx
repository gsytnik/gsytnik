import { type SubmitEvent } from 'react'
import { GitHubIcon, LinkedInIcon, MailIcon } from '../icons.tsx'

const inbox = 'gsytnik25@gmail.com'

function sendMessage(event: SubmitEvent<HTMLFormElement>) {
  event.preventDefault()
  const form = new FormData(event.currentTarget)
  const name = String(form.get('name') ?? '').trim()
  const email = String(form.get('email') ?? '').trim()
  const message = String(form.get('message') ?? '').trim()
  const body = `${message}\n\n${name}\n${email}`
  const url = `mailto:${inbox}?subject=${encodeURIComponent(`Message from ${name}`)}&body=${encodeURIComponent(body)}`
  window.location.href = url
}

function Contact() {
  return (
    <>
      <h1>Contact</h1>
      <ul className="contact-links">
        <li>
          <a href="https://www.linkedin.com/in/gsytnik">
            <LinkedInIcon />
            linkedin.com/in/gsytnik
          </a>
        </li>
        <li>
          <a href={`mailto:${inbox}`}>
            <MailIcon />
            {inbox}
          </a>
        </li>
        <li>
          <a href="https://github.com/gsytnik">
            <GitHubIcon />
            github.com/gsytnik
          </a>
        </li>
      </ul>
      <form className="contact-form" onSubmit={sendMessage}>
        <label>
          Name
          <input name="name" type="text" autoComplete="name" required />
        </label>
        <label>
          Email
          <input name="email" type="email" autoComplete="email" required />
        </label>
        <label>
          Message
          <textarea name="message" required />
        </label>
        <button type="submit">Send message</button>
        <p>Send message opens your email app with this filled in.</p>
      </form>
    </>
  )
}

export default Contact
