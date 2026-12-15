type LoadingProps = {
  text?: string;
};

// Poruka koja se prikazuje dok se podaci učitavaju.
export default function Loading({ text = "Učitavanje..." }: LoadingProps) {
  return (
    <p role="status" className="text-sm">
      {text}
    </p>
  );
}
