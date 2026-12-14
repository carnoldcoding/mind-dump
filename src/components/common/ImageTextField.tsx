import { plainText } from "./plainText";

interface ImageTextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** No spell check or autocorrect: for paths no dictionary knows. */
  plain?: boolean;
}

export const ImageTextField = ({ label, value, onChange, plain }: ImageTextFieldProps) => {
    return (
        <div className="w-full flex gap-4">
            <div className="border border-nier-150 flex h-12 relative w-full">
                <input
                    {...plainText(plain)}
                    type="text"
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    placeholder=" " 
                    className="peer focus:outline focus:border-nier-dark w-full p-2 px-4"
                />
                <label className="absolute left-4 top-3 text-gray-500 pointer-events-none transition-all peer-focus:top-[-10px] peer-focus:left-2 peer-focus:text-body peer-focus:bg-nier-100-lighter peer-focus:px-1 peer-[:not(:placeholder-shown)]:top-[-10px] peer-[:not(:placeholder-shown)]:left-2 peer-[:not(:placeholder-shown)]:text-body peer-[:not(:placeholder-shown)]:bg-nier-100-lighter peer-[:not(:placeholder-shown)]:px-1">
                    {label}
                </label>
            </div>
            <div className="border border-nier-150 w-15 cursor-pointer bg-cover bg-no-repeat bg-center" style={{
                backgroundImage: `url(${value})`
            }}>
            </div>
        </div>
    );
};