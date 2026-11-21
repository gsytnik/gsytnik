import profilePicture from '../assets/profile.jpg'

function Featured() {
  return (
    <div className="featured">
      <h2>Learn Russian</h2>
      <p className="featured-description">
        Currently in progress is a russian language learning app, which will soon be available under ELLA (Efficient Language Learning App).
        The app will feature alphabet practice and flashcards of the 2,000 most common words used in the Russian language and their conjugations
        taught through a spaced repetition system. Progress will be trackable if you are logged in.
      </p>
      <p className="featured-note">
        Creating an account does not cost anything or require any personal information - just a username and password.
      </p>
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
