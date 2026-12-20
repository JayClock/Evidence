import * as Primitive from '@radix-ui/react-collapsible';
import {
  createContext,
  memo,
  useContext,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { cn } from '../../utils';

const CollapsibleOpen = createContext(false);

export function Collapsible({
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  ...props
}: ComponentProps<typeof Primitive.Root>) {
  const [internalOpen, setOpen] = useState(defaultOpen);
  const open = controlledOpen ?? internalOpen;
  return (
    <CollapsibleOpen.Provider value={open}>
      <Primitive.Root
        data-slot="collapsible"
        open={open}
        onOpenChange={(next) => {
          if (controlledOpen === undefined) setOpen(next);
          onOpenChange?.(next);
        }}
        {...props}
      />
    </CollapsibleOpen.Provider>
  );
}
export function CollapsibleTrigger(
  props: ComponentProps<typeof Primitive.Trigger>,
) {
  return <Primitive.Trigger data-slot="collapsible-trigger" {...props} />;
}
export function CollapsibleContent(
  props: ComponentProps<typeof Primitive.Content>,
) {
  return <Primitive.Content data-slot="collapsible-content" {...props} />;
}

type DisclosureContentProps = ComponentProps<'div'> & {
  open: boolean;
  /** Search, keyboard navigation and other direct actions skip the transition. */
  instant?: boolean;
  /** Mount expensive content on demand and remove it after the close transition. */
  unmount?: boolean;
  /** When supplied, use the surface-exit token and notify after the row leaves. */
  onExited?: () => void;
};

// A row can lose its active-step controls in the same render that closes it.
// Keep its last open contents until the grid has finished collapsing.
const DisclosureBody = memo(
  ({ children }: { children: ReactNode; closing: boolean }) => <>{children}</>,
  (_, next) => next.closing,
);

export function DisclosureContent({
  open,
  instant,
  unmount,
  onExited,
  className,
  children,
  ref: forwardedRef,
  ...props
}: DisclosureContentProps) {
  const ref = useRef<HTMLDivElement>(null);
  useImperativeHandle(forwardedRef, () => ref.current!, []);
  const onExitedRef = useRef(onExited);
  const [retained, setRetained] = useState(open);
  if (unmount && open && !retained) setRetained(true);
  const tracksExit = Boolean(onExited) || (unmount && retained);
  useLayoutEffect(() => {
    onExitedRef.current = onExited;
  }, [onExited]);

  useLayoutEffect(() => {
    if (open || !tracksExit) return;
    // A zero-motion surface has no transitionend event. Wait only for work
    // actually in flight, and ignore a canceled exit if the row reopens.
    const animations = ref.current?.getAnimations?.() ?? [];
    let active = true;
    const finish = () => {
      if (!active) return;
      if (unmount) setRetained(false);
      onExitedRef.current?.();
    };
    if (animations.length) {
      void Promise.allSettled(
        animations.map((animation) => animation.finished),
      ).then(finish);
    } else {
      finish();
    }
    return () => {
      active = false;
    };
  }, [open, instant, tracksExit, unmount]);

  return (
    <div
      data-slot="disclosure-content"
      {...props}
      ref={ref}
      className={cn('min-w-0', className)}
      data-motion-disclosure=""
      data-state={open ? 'open' : 'closed'}
      data-instant={instant || undefined}
      data-exit={Boolean(onExited) || undefined}
      inert={!open}
      aria-hidden={!open || undefined}
    >
      <div data-slot="disclosure-clip">
        {unmount
          ? (open || retained) && (
              <DisclosureBody closing={!open}>{children}</DisclosureBody>
            )
          : children}
      </div>
    </div>
  );
}

/** Keep Radix's trigger relationship while grid transitions own visibility. */
export function CollapsibleDisclosure(
  props: Omit<DisclosureContentProps, 'open'>,
) {
  const open = useContext(CollapsibleOpen);
  return (
    <Primitive.Content asChild forceMount>
      <DisclosureContent {...props} open={open} />
    </Primitive.Content>
  );
}
