import { useRef } from "react";
import { Navigate } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader";
import Desktop from "./Desktop";
import { useTrustedDevice } from "../../context/TrustedDeviceContext";
import Loader from "../../components/common/Loader";
import { useIsPhone } from "../../hooks/useIsPhone";
import gsap from "gsap";
import { PhoneScreen, PublicBar } from "../../components/phone";
import { useLoopTimeline } from "../../hooks/useLoopTimeline";
import { useRevealTimeline } from "../../hooks/useRevealTimeline";
import { decode, fade } from "../../utils/motion";
import { SystemHome } from "./phone/SystemHome";
import { useSystemApp } from "./phone/useSystemApp";
import { LibraryPhone } from "./components/Library/Phone";
import { BodyPhone } from "./components/Body/Phone";
import { MindPhone } from "./components/Mind/Phone";
import { FinancesPhone } from "./components/Finances/Phone";

/** The System gate on a phone, while the trusted-device probe runs (spec R38). */
const PhoneGate = () => {
    const scope = useRef<HTMLDivElement>(null);
    useRevealTimeline(true, (tl) => {
        fade(tl, '[data-gate-title]');
        decode(tl, '[data-gate-title]', 'SYSTEM', '<');
    }, scope);
    // The reticle turns once in 12 s, in 48 steps, like the prototype's.
    useLoopTimeline(() => {
        gsap.to('[data-gate-reticle]', { rotation: 360, duration: 12, ease: 'steps(48)', repeat: -1, transformOrigin: '50% 50%' });
    }, scope);
    return (
        <PhoneScreen>
            <PublicBar title="System" sub="checking device" />
            <div ref={scope} className="flex-1 flex flex-col items-center justify-center gap-5">
                <h1 data-gate-title className="text-display uppercase text-nier-dark">SYSTEM</h1>
                <svg data-gate-reticle aria-hidden="true" viewBox="0 0 50 50" className="w-20 h-20">
                    <circle cx="25" cy="25" r="20" fill="none" stroke="var(--color-nier-dark)" strokeWidth="2" strokeDasharray="30 10 4 10" />
                </svg>
                <p className="text-eyebrow uppercase tracking-[0.3em] text-nier-text-dark/60">verifying device</p>
            </div>
        </PhoneScreen>
    );
};

/** On a phone: System home, or the app the address names (spec D6). */
const PhoneSystem = () => {
    const { app, open } = useSystemApp();
    if (app === 'library') return <LibraryPhone />;
    if (app === 'body') return <BodyPhone />;
    if (app === 'mind') return <MindPhone />;
    if (app === 'finances') return <FinancesPhone />;
    return <SystemHome onOpen={open} />;
};

const System = () => {
    const { trusted, loading } = useTrustedDevice();
    const phone = useIsPhone();

    if (loading) {
        if (phone) return <PhoneGate />;
        return (
            <>
                <PageHeader name="SYSTEM" />
                <Loader />
            </>
        );
    }

    if (!trusted) {
        return <Navigate to="/" replace />;
    }

    if (phone) return <PhoneSystem />;

    return (
        <>
            <PageHeader name="SYSTEM" />
            <Desktop />
        </>
    );
};

export default System;
