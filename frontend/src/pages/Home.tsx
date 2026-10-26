import profilePicture from '../assets/profile.jpg'

function Featured() {
  return (
    <div className="featured">
      <h2>Learn Russian</h2>
      <p className="featured-description">
        Currently in progress is a russian language learning app, which will soon be available under RuLearn.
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
  return (
    <section className="personal-status">
      <div className="profile-header">
        <img
          className="profile-picture"
          src={profilePicture}
          alt="Portrait of Gennady Sytnik"
        />
        <h1>Gennady Sytnik</h1>
      </div>
      <div className="profile-info">
        <p className="employment-status">
          <span className="status-dot" />
          Software Engineer @ TotalMed
        </p>

        <p className="opportunities">
          Open to new opportunities
        </p>
      </div>
      
    </section>
  )
}

function Home() {
  return (
    <>
      <p className="welcome-message">Welcome to my personal site. Here you can find my resume, contact info, and more.</p>
      <PersonalStatus />
      <Featured />
    </>
  )
}

export default Home
