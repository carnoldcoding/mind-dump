import { Outlet, useLocation } from 'react-router';
import Navigation from './Navigation';
import NavigationMobile from './NavigationMobile';
import { useState, useEffect, useRef } from 'react';
import BackgroundAnimations from './BackgroundAnimations';
import CornerLines from './BootSequence/CornerLines';
import TriangleGrid from './BootSequence/TriangleGrid';
import BottomBar from './BootSequence/BottomBar';
import { BootSequenceProvider } from '../../context/BootSequenceContext';
import { useStageState } from '../../context/bootSequence';
import { PhoneBoot } from '../phone/PhoneBoot';
import { SearchModal } from '../search/SearchModal';
import { useMotionDevChords } from '../../hooks/useMotionDevChords';
import type { BreakpointType } from '../../types';

const Layout = () => {
  return (
    <BootSequenceProvider>
      <LayoutContent />
    </BootSequenceProvider>
  );
};

const getBreakpoint = (width: number): BreakpointType => {
  if (width < 768) return 'mobile';
  if (width < 1024) return 'tablet';
  return 'desktop';
};

// Split out from Layout so it can read the boot stage — a component can't
// consume a context it renders the Provider for.
const LayoutContent = () => {
  // Read the width synchronously for the first render, not a 'desktop'
  // constant corrected by an effect afterwards. The boot timeline binds its
  // targets at build time, and GSAP resolves selectors then — so if the wrong
  // nav is mounted on the first frame, the real one is bound too late to ever
  // animate. This also removes the flash of desktop nav a phone used to paint
  // before the effect switched it. See docs/adr/0007-gsap-timelines-own-motion.
  const [breakpoint, setBreakpoint] = useState<BreakpointType>(() =>
    getBreakpoint(typeof window === 'undefined' ? 1024 : window.innerWidth),
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  // Page content (the actual games/reviews/etc. panel) waits for the same
  // stage the header decode waits for, so the body doesn't render ahead of
  // the background/nav construction finishing.
  const { active: headerReady } = useStageState('header');
  const { settled: bootDone } = useStageState('done');
  const phone = breakpoint === 'mobile';
  // A phone shows the page at 'done': the header stage is the page name alone.
  const contentReady = phone ? bootDone : headerReady;

  // The nav band is genuinely `position: fixed` (see NavigationMobile /
  // Navigation), so it overlays the top of the scroll area and main must
  // reserve its height. Measured, not a constant: the bar is one height on
  // mobile and another on desktop — the same reason usePanelHeight measures
  // rather than hardcodes the chrome above a panel. Re-measured on breakpoint
  // swap (the nav element is replaced) and on resize.
  const [navHeight, setNavHeight] = useState(0);

  // The one scroll container (see index/custom.css #app-scroll). The document
  // no longer scrolls, so react-router's window-based ScrollRestoration has
  // nothing to act on — resetting this container to the top on navigation is
  // what "each page opens at its top" means now.
  const scrollRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    // Method guarded too, not just the ref: jsdom gives an element no
    // scrollTo, so the test shell would throw without it.
    scrollRef.current?.scrollTo?.({ top: 0 });
  }, [pathname]);

  // Mounted by the shell, like SearchModal, so the chords work on every page.
  useMotionDevChords();

  useEffect(() => {
    const handleResize = () => setBreakpoint(getBreakpoint(window.innerWidth));

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Measure the fixed nav band and hand its height to main below. Keyed on
  // breakpoint because the mobile and desktop navs are different elements, so
  // the query has to run again after a swap. The ResizeObserver also catches
  // the bar changing height without a viewport resize (nothing does today, but
  // it keeps the reservation honest if the bar's contents ever grow).
  useEffect(() => {
    const bar = document.querySelector('[data-top-rule]');
    if (!bar) return;

    const measure = () => setNavHeight(bar.getBoundingClientRect().height);
    measure();

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(measure)
      : null;
    observer?.observe(bar);
    window.addEventListener('resize', measure);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [breakpoint]);

  const toggleSidebar = () => setIsSidebarOpen(!isSidebarOpen);

  return (
      <div id="nier-grid">
        {/* On a phone the triangles and corner lines are boot only, and the
            footer band's readouts live in the menu (spec R29). */}
        {(!phone || !bootDone) && <TriangleGrid />}
        {(!phone || !bootDone) && <CornerLines />}
        {breakpoint === 'desktop' &&
          <BackgroundAnimations />
          }
        {!phone && <BottomBar />}
        {phone && !bootDone && <PhoneBoot />}
          {/* dvh, not vh: on iOS Safari 100vh is the viewport with the
              toolbars retracted, so vh here left the document taller than
              what's actually visible even with nothing to scroll to. */}
          <div id="app-scroll" ref={scrollRef}>

            { phone ? null : breakpoint != 'desktop' ?
            <NavigationMobile
              isOpen={isSidebarOpen}
              onClose={toggleSidebar}
            />
            :
            <Navigation /> }

              {/* Top padding is the measured nav height plus an 8px breath (=
                  the header's own bottom gap, §9 rhythm), so the title lands
                  just under the dotted strip at either breakpoint. Inline rather
                  than a utility because the value is measured, not a fixed step —
                  the mirror of .nier-page-bottom reserving the fixed footer. */}
              {/* A phone page brings its own bar and fills the screen, so main
                  reserves nothing for a nav band or a footer. */}
              <main
                  style={{ paddingTop: !phone && navHeight ? navHeight + 8 : undefined }}
                  className={`${phone ? '' : 'max-w-7xl mx-auto px-2 nier-page-bottom'} ${!contentReady ? 'invisible' : ''}`}
              >
                  <Outlet />
              </main>
          </div>
          {/* Reachable from every page, so it is mounted by the shell rather
              than by any one of them. It renders nothing until opened. */}
          <SearchModal />
      </div>
  );
};

export default Layout;