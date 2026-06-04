export default function RecordingWave() {
  return (
    <div className="flex items-center justify-center gap-[2px] h-8" aria-label="Đang thu âm">
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="wave-bar" />
      ))}
    </div>
  );
}
