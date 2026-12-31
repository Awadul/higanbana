import Image from "next/image";

export default function Home() {
  return (
    <main>
      <section className="hero" id="top">
        <div className="hero-art"><Image src="/red-spider-lily.jpg" alt="A dark figure beneath a clock, surrounded by red spider lilies" fill priority sizes="100vw" /></div>
        <div className="shade" />
        <header className="header">
          <a className="brand" href="#top" aria-label="Higanbana home"><span className="brand-mark">✳</span><span>HIGANBANA<small>彼岸花 &nbsp; / &nbsp; THE OTHER SHORE</small></span></a>
          <nav aria-label="Main navigation"><a href="#story">THE STORY</a><a href="#meaning">THE FLOWER</a><a className="nav-link" href="#story">ENTER THE WORLD <span>↗</span></a></nav>
        </header>
        <div className="hero-content">
          <div className="eyebrow"><span className="red-dot" /> A TALE BETWEEN WORLDS <span className="eyebrow-line" /> 01 / 03</div>
          <h1>Where time<br /><em>stands still.</em></h1>
          <p>Somewhere between the last goodbye and the next beginning, a flower blooms.</p>
          <a className="explore" href="#story"><span>EXPLORE THE STORY</span><span className="arrow">↗</span></a>
        </div>
        <div className="hero-bottom"><span>SCROLL TO WANDER <span className="down">↓</span></span><span className="hero-bottom-right">A STUDY IN BEAUTY &amp; IMPERMANENCE <b>✳</b></span></div>
        <div className="side-label">THE FLOWER OF THE EQUINOX &nbsp; / &nbsp; 彼岸花</div>
      </section>
      <section className="story" id="story">
        <div className="section-index"><span>01 / THE STORY</span><span>✳</span></div>
        <div className="story-grid"><div><p className="kicker">A FLOWER AT THE EDGE OF TIME</p><h2>Beautiful things<br /><em>do not stay.</em></h2></div><div className="story-copy"><span className="japanese">彼岸花</span><p>In the quiet space between seasons, the red spider lily appears. Its petals reach outward like a final, beautiful gesture.</p><p>Known in Japan as <em>higanbana</em>, it has long been associated with parting, remembrance, and the mysterious passage from one world to another.</p><a href="#meaning">DISCOVER ITS MEANING <span>↘</span></a></div></div>
      </section>
      <section className="meaning" id="meaning"><div className="meaning-art"><Image src="/red-spider-lily.jpg" alt="Red spider lilies against flowing dark fabric" fill sizes="(max-width: 700px) 100vw, 50vw" /></div><div className="meaning-copy"><p className="kicker">02 / THE FLOWER</p><span className="flower-symbol">✳</span><h2>A bloom for<br /><em>the departed.</em></h2><p>Its flowers and leaves never meet. One arrives only after the other has gone—a quiet reminder of the things we carry, even after they disappear.</p><a href="#top">RETURN TO THE BEGINNING <span>↑</span></a></div></section>
      <footer><span>✳ &nbsp; HIGANBANA</span><span>A MOMENT, HELD FOREVER.</span><a href="#top">BACK TO TOP ↑</a></footer>
    </main>
  );
}
