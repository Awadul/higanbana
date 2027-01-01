import JourneyMotion from "./journey-motion";
import { chapters, number } from "./chapters";

function Arrow({ up = false }: { up?: boolean }) {
  return (
    <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="24" cy="24" r="23" />
      <path d="M24 13v21m-7-7 7 7 7-7" transform={up ? "rotate(180 24 24)" : undefined} />
    </svg>
  );
}

export default function Home() {
  return (
    <main id="top">
      <JourneyMotion />
      {chapters.map(([id, name, first, last, prose], i) => {
        const Heading = i ? "h2" : "h1";
        return (
          <section key={id} className={i ? "act" : "act opening"} id={i ? id : undefined} aria-labelledby={id+"-title"}>
            <div className="shot">
              <div className="copy">
                {i ? <p className="chapter">{number(i)} &ensp; / &ensp; {name}</p> : <p className="inscription" lang="ja">彼岸花</p>}
                <Heading id={id+"-title"}>{first}<br /><em>{last}</em></Heading>
                {i ? <p>{prose}</p> : <p className="subtitle">A tale of the red spider lily</p>}
                {!i && <a className="more" href="#hour"><Arrow />Scroll to begin</a>}
                {i === chapters.length-1 && <a className="more" href="#top"><Arrow up />Begin again</a>}
              </div>
            </div>
          </section>
        );
      })}
    </main>
  );
}
