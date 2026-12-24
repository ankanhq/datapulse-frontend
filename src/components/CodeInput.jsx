import { forwardRef, useState } from "react";
import { CODE_LENGTH, readCode } from "../lib/signInCode";

/** One real text box over drawn squares. With a box per digit, phones and
 *  keyboards that fill in or paste a code put it all in one box and lost most of it. */
const CodeInput = forwardRef(function CodeInput({ id, value, onChange }, ref) {
  const [focused, setFocused] = useState(false);
  const next = Math.min(value.length, CODE_LENGTH - 1);
  return (
    <div className="relative mt-5">
      <div aria-hidden="true" className="flex gap-1.5">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <span
            key={i}
            className={`flex h-14 min-w-0 flex-1 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-xl font-semibold text-slate-50 ${focused && i === next ? "ring-2 ring-pulse-400" : ""}`}
          >
            {value[i] || ""}
          </span>
        ))}
      </div>
      <input
        ref={ref}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        autoCorrect="off"
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(readCode(e.target.value))}
        onPaste={(e) => {
          // Pasting replaces what is there, so a second try never mixes two codes.
          const code = readCode(e.clipboardData.getData("text"));
          if (!code) return;
          e.preventDefault();
          onChange(code);
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // Typing always continues at the end, where the ring is.
        onSelect={(e) => {
          const end = e.target.value.length;
          if (e.target.selectionStart === e.target.selectionEnd && e.target.selectionEnd !== end) e.target.setSelectionRange(end, end);
        }}
        className="absolute inset-0 h-full w-full cursor-text rounded-xl bg-transparent text-base text-transparent caret-transparent opacity-0 outline-none"
      />
    </div>
  );
});

export default CodeInput;
