import { useToastStore } from '@/store/toast.store'

export function useToast() {
  const push = useToastStore((s) => s.push)
  const dismiss = useToastStore((s) => s.dismiss)
  const clear = useToastStore((s) => s.clear)
  return { toast: push, dismiss, clear }
}

export default useToast