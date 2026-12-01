/** React's form `action` prop is typed as returning void. These server actions also return a result for the composer. */
export function asFormAction(action: (formData: FormData) => Promise<unknown>): (formData: FormData) => Promise<void> {
  return action as (formData: FormData) => Promise<void>;
}
