import { plainText } from "./plainText";

interface BigTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** No spell check or autocorrect: for names no dictionary knows. */
  plain?: boolean;
}

export const BigTextField = ({ label, value, onChange, plain }: BigTextFieldProps) => {
  return (
    <div className="border border-nier-150 flex relative w-full min-h-32">
      <textarea
        {...plainText(plain)}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder=" " 
        className="peer focus:outline focus:border-nier-dark w-full p-2 px-4 resize-y min-h-32"
      />
      <label className="capitalize absolute left-4 top-3 text-gray-500 pointer-events-none transition-all peer-focus:top-[-10px] peer-focus:left-2 peer-focus:text-body peer-focus:bg-nier-100-lighter peer-focus:px-1 peer-[:not(:placeholder-shown)]:top-[-10px] peer-[:not(:placeholder-shown)]:left-2 peer-[:not(:placeholder-shown)]:text-body peer-[:not(:placeholder-shown)]:bg-nier-100-lighter peer-[:not(:placeholder-shown)]:px-1">
        {label}
      </label>
    </div>
  )
}