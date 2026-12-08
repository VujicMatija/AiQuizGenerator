type AuthInputProps = {
  id: string;
  label: string;
  type: "text" | "email" | "password";
  autoComplete?: string;
};

export default function AuthInput({
  id,
  label,
  type,
  autoComplete,
}: AuthInputProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        name={id}
        type={type}
        autoComplete={autoComplete}
        required
        className="mt-2 w-full border border-neutral-300 bg-[#eadfd2] px-3 py-2.5 text-sm focus:border-black focus:outline-none"
      />
    </div>
  );
}