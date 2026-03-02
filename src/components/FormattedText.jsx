export default function FormattedText({ text }) {
  if (!text) return null;
  const segments = text.split(/(?<=\.)\s+|(?<=;)\s+|\n/).filter(Boolean);
  if (segments.length <= 1) return <span>{text}</span>;
  return (
    <>
      {segments.map((seg, i) => (
        <p key={i} style={{ margin: '0.35rem 0' }}>{seg}</p>
      ))}
    </>
  );
}
