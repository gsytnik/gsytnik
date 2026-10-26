import { type SubmitEvent } from 'react'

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
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M4.98 3.5C4.98 4.88 3.88 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5zM.5 8.5h4V24h-4V8.5zM8.5 8.5h3.8v2.1h.05c.53-1 1.84-2.1 3.79-2.1 4.05 0 4.8 2.67 4.8 6.14V24h-4v-7.7c0-1.84-.03-4.2-2.56-4.2-2.56 0-2.95 2-2.95 4.06V24h-4V8.5z"
              />
            </svg>
            linkedin.com/in/gsytnik
          </a>
        </li>
        <li>
          <a href={`mailto:${inbox}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M2 5.5A2.5 2.5 0 0 1 4.5 3h15A2.5 2.5 0 0 1 22 5.5v13a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 18.5v-13zm2.2.5 7.1 5.15a1.2 1.2 0 0 0 1.4 0L19.8 6H4.2zm15.8 1.55-6.35 4.6a2.8 2.8 0 0 1-3.3 0L4 7.55V18.5c0 .28.22.5.5.5h15c.28 0 .5-.22.5-.5V7.55z"
              />
            </svg>
            {inbox}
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
