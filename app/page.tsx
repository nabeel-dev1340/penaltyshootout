import { GameShell } from '@/game/GameShell'

// The game itself is a WebGL canvas, so this server-rendered section is what
// search engines and AI crawlers actually read. It is screen-reader visible
// (sr-only), accurate to the game, and mirrored by the FAQPage JSON-LD below.
const faq = [
  {
    q: 'Is Penalty Shootout Arena free to play?',
    a: 'Yes. Penalty Shootout Arena is a completely free penalty kick game that runs in your web browser — no download, no install, and no sign-up required.',
  },
  {
    q: 'Can I play penalty shootouts online against friends?',
    a: 'Yes. Online 1v1 matches you against another player on any device — use quick match to face whoever is in the queue, or create a private room and share the 4-letter code with a friend. You can also pass one device around in Local Duel mode.',
  },
  {
    q: 'How do I take a penalty kick?',
    a: 'Drag from anywhere on the screen: the direction of your drag sets shot placement and the distance sets power. Harder shots are tougher to place, and your striker’s power, accuracy, curve, and composure ratings shape every kick.',
  },
  {
    q: 'How do I save penalties as the goalkeeper?',
    a: 'Point at the goal to aim your dive — a marker tracks your pointer — then tap or click to commit. Your keeper’s reach and reflexes set how far and how fast they can dive, and good saves parry the ball wide or over the bar.',
  },
  {
    q: 'What devices can I play on?',
    a: 'Any modern browser on desktop, laptop, tablet, or phone. The game supports mouse, touch, and haptic feedback on mobile, and every visual is generated in code, so there are no big asset downloads.',
  },
]

const faqJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faq.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
}

export default function Home() {
  return (
    <>
      <GameShell />
      <section className="sr-only" aria-label="About Penalty Shootout Arena">
        <h2>About Penalty Shootout Arena</h2>
        <p>
          Penalty Shootout Arena is a free 3D penalty shootout game you can play
          online in your browser. Pick a legendary striker and goalkeeper, choose
          a stadium, and go through the full drama of a real shootout: drag to
          bend shots into the corners, read the keeper&apos;s movement, then swap
          ends and dive to make saves yourself. Realistic ball physics, slow-motion
          replays, goal-line technology calls, and a living crowd make every
          decisive kick feel like a cup final.
        </p>
        <h2>Game modes</h2>
        <ul>
          <li>
            <strong>Vs AI</strong> — the classic penalty shootout against the
            machine, with three difficulty levels, 3, 5, or 10-kick formats, and
            sudden death.
          </li>
          <li>
            <strong>Online 1v1</strong> — live multiplayer penalties against real
            opponents: quick match, or host a private room and invite a friend
            with a 4-letter code.
          </li>
          <li>
            <strong>Local Duel</strong> — pass-and-play on one device, where the
            keeper secretly commits a dive before the shooter steps up.
          </li>
          <li>
            <strong>Custom Match</strong> — set your own rules, pick the exact
            opponent, or switch to pure shooting and goalkeeping drills.
          </li>
        </ul>
        <h2>Frequently asked questions</h2>
        {faq.map(({ q, a }) => (
          <div key={q}>
            <h3>{q}</h3>
            <p>{a}</p>
          </div>
        ))}
      </section>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }}
      />
    </>
  )
}
