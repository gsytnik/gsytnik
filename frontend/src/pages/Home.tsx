import EllaBrand from '../EllaBrand.tsx'
import { FeaturedStarIcon } from '../icons.tsx'
import profilePicture from '../assets/profile.jpg'

function Featured() {
  return (
    <div className="featured">
      <p className="featured-badge">
        <FeaturedStarIcon />
        Featured
      </p>
      <EllaBrand heading="div" size="card" />
      <section className="featured-body">
        <p>Ella, the Efficient Language Learning App, is now LIVE!</p>
        <p>
          The app currently offers Russian. Content includes the alphabet, common roots, the top 2000 words, and some conjugations to get you
          from zero to conversational as quickly as possible.
        </p>
        <p>In order to use Ella and track progress, you will need to create an account.</p>
        <a href="/ella" className="ella-cta">
          Check it out
        </a>
      </section>
      <section className="featured-note">
        <p>
          Creating an account does not cost anything or require any personal information - just a username and password.
        </p>
      </section>
    </div>
  )
}

function PersonalStatus() {
  // Flip this when your job-search status changes.
  const openToOpportunities = true
  const opportunitiesLabel = openToOpportunities
    ? 'Open to new opportunities'
    : 'Not currently seeking a new role'

  return (
    <section className="personal-status">
      <div className="profile-header">
        <img
          className="profile-picture"
          src={profilePicture}
          alt="Portrait of Gennady Sytnik"
        />
        <div className="profile-identity">
          <h1>Gennady Sytnik</h1>
          <p className="employment-status">Software Engineer @ TotalMed</p>
        </div>
      </div>
      <div className="profile-info">
        <span
          className="status-dot"
          data-status={openToOpportunities ? 'open' : 'closed'}
          aria-hidden="true"
        />
        <p className="opportunities">{opportunitiesLabel}</p>
      </div>
    </section>
  )
}

function Home() {
  return (
    <>
      <p>Welcome to my personal site. Here you can find my resume, contact info, and more.</p>
      <PersonalStatus />
      <Featured />
    </>
  )
}

export default Home
