/** Wygląd zakładki, wspólny dla linków (filtry) i przycisków (strona główna). */
export const TAB =
  "relative flex cursor-pointer flex-col items-center justify-center whitespace-nowrap font-semibold leading-tight text-mute transition-colors hover:text-brand max-sm:text-[0.9375rem] " +
  "aria-[current=true]:text-ink aria-pressed:text-ink " +
  "after:absolute after:inset-x-0 after:-bottom-px after:h-[3px] after:origin-center after:scale-x-0 after:bg-brand after:transition-transform after:duration-200 " +
  "aria-[current=true]:after:scale-x-100 aria-pressed:after:scale-x-100";
