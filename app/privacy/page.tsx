export const metadata = { title: "Privacy — What's On?" };

export default function Privacy() {
  return <main className="admin-wrap">
    <a href="/" className="back">← Back to What&apos;s On?</a>
    <h1>Privacy</h1>
    <p>You don&apos;t need an account, and we don&apos;t ask for your name, email or location.</p>
    <h2>Kept in your browser</h2>
    <p>Your quiz answers (name, age group, area and interests), your saved events, the events you marked as going, your light or dark choice and a random ID. Clearing your browser data removes them.</p>
    <h2>When you tap “I&apos;m going”</h2>
    <p>We store a scrambled version of your random ID and of your internet (IP) address against that event. This stops the same person or connection adding lots of votes. Undoing your vote deletes that record.</p>
    <h2>Services we use</h2>
    <p>Netlify hosts the site, Supabase stores the events and votes, and Google Fonts supplies the headline font. Like most web services, they receive your IP address when your browser or the site contacts them.</p>
    <h2>Contact</h2>
    <p>Questions, corrections or removal requests: <a className="back" href="mailto:robevans1276k@gmail.com">robevans1276k@gmail.com</a></p>
    <h2>Other websites</h2>
    <p>Ticket and venue links take you to other sites, which have their own privacy rules.</p>
  </main>;
}
