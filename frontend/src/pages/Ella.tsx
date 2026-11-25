import EllaBrand from '../EllaBrand.tsx'
import { onSpaLinkClick } from '../navigate.ts'

function Ella() {
  return (
    <>
      <header className="ella-header">
        <EllaBrand heading="h1" size="hero" />
        <a
          href="/ella/home"
          className="ella-cta"
          onClick={(event) => onSpaLinkClick(event, '/ella/home')}
        >
          Take me there
        </a>
      </header>
      <section className="ella-about">
        <h2>About Ella</h2>
        <p>
          In almost every language, knowing just the top 5,000 most commonly used words is enough to allow you to understand more than 95% of everyday conversation.
          Knowing just the top 2,000 allows you to cover over 80% of everyday speech. Reaching this point allows you to converse with native speakers, quickly build fluency, and learn new words.
        </p>
        <p>
          Conjugation is secondary. This is because many conjugations are similar to the base word, so comprehension of the language does not require nearly as
          much knowledge of grammar as vocabulary. The goal of learning a language for many people is to be able to communicate, and you can do this with minimal grammar.
        </p>
        <p>
          Ella, the Efficient Language Learning App, does exactly this. It aims to teach you the top 2000 words in the target language with audio examples, followed by conjugation of specific words.
          Using a vocab-first, grammar-second approach, Ella gives you the shortest path from zero to conversational, opening the door to fluency in the future.
        </p>
        <p>
          Ella currently only supports Russian, with plans to add Spanish in the future. There are no plans to add other languages at this time.
        </p>
      </section>
    </>
  )
}

export default Ella
