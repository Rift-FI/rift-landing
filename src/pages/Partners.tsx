import { Fragment } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import { Reveal } from "../components/rift/Reveal";
import { I } from "../lib/rift-data";
import { InstitutionalFooter } from "../components/rift/institutional";

/**
 * /partners — the Distribution Partner Program.
 *
 * A partner refers people to Rift with their own code (the same one in their
 * Rift wallet) and earns 0.30% of the volume those people move — off-ramps,
 * on-ramps and wallet-to-wallet. The cut comes OUT of Rift's fee, not on top,
 * so it never costs the people they refer anything extra.
 *
 * "Become a partner" links to the dashboard, where they link their Rift app
 * (QR or a 9-digit code, WhatsApp-Web style) and see who they referred, what
 * those people moved, and what they've earned — withdrawable to their Rift
 * address in USDC.
 */

const STEPS: { n: string; title: string; body: string }[] = [
  {
    n: "01",
    title: "Link your Rift app",
    body: "Open the dashboard, scan the QR with your Rift app or type the 9-digit code. No new password, no new account — your wallet is the login.",
  },
  {
    n: "02",
    title: "Share your code",
    body: "It's the same referral code that's already in your Rift wallet. Anyone who joins on it is tied to you for good.",
  },
  {
    n: "03",
    title: "Earn on every move",
    body: "0.30% of everything the people you referred cash out, buy, bridge or send — paid out of Rift's fee, not added to theirs.",
  },
  {
    n: "04",
    title: "Withdraw to your wallet",
    body: "Your earnings sit as USDC in your partner balance. Withdraw to your Rift address whenever you want.",
  },
];

const EARNS: { label: string; body: string }[] = [
  { label: "Cash-outs", body: "Off-ramps to mobile money and banks." },
  { label: "Top-ups", body: "On-ramps, where the corridor is live." },
  { label: "Sends", body: "Wallet-to-wallet transfers." },
];

export const Partners = () => (
  <Fragment>
    <Helmet>
      <html lang="en" />
      <title>Earn with every person you bring to Rift — Partner Program</title>
      <meta
        name="description"
        content="Refer people to Rift and earn 0.30% of everything they move — cash-outs, top-ups and sends. Paid out of Rift's fee, withdrawable to your wallet in USDC."
      />
      <link rel="canonical" href="https://riftfi.com/partners" />
      <meta property="og:type" content="website" />
      <meta
        property="og:title"
        content="Rift Distribution Partner Program"
      />
      <meta
        property="og:description"
        content="Refer people to Rift and earn 0.30% of everything they move. Withdrawable to your wallet in USDC."
      />
      <meta property="og:url" content="https://riftfi.com/partners" />
    </Helmet>

    <header className="hero hero--center" id="top">
      <div className="wrap hero-in">
        <h1>
          <span className="h1-strong">Bring people to Rift. </span>
          <span className="h1-muted">Earn on everything they move.</span>
        </h1>
        <p className="hero-lead">
          Share your code, and earn <strong>0.30%</strong> of every cash-out,
          top-up and send from the people you refer — paid out of Rift's fee,
          never added to theirs.
        </p>
        <div className="hero-cta">
          <Link className="btn btn-primary btn-lg" to="/partners/dashboard">
            Become a partner {I.arrow}
          </Link>
          <a className="btn btn-secondary btn-lg" href="mailto:admin@riftfi.com?subject=Rift%20Partner%20Program">
            Talk to us {I.arrowR}
          </a>
        </div>
      </div>
    </header>

    <section className="band" id="how">
      <div className="wrap">
        <div className="head-2col">
          <div>
            <span className="kicker">
              <span className="n">01</span> How it works
            </span>
            <h2 style={{ marginTop: 18 }}>
              Your wallet is the login.
              <br />
              Your code is the business.
            </h2>
          </div>
          <p className="lead measure">
            No dashboard password, no separate sign-up. You link your Rift app
            once — scan a QR or type a 9-digit code, the way WhatsApp Web pairs
            — and everything you've referred is right there: who joined on your
            code, what they moved, and what you've earned.
          </p>
        </div>
        <div className="segs" style={{ marginTop: 40 }}>
          {STEPS.map((s) => (
            <Reveal key={s.n} className="seg">
              <div className="seg-name">{s.n}</div>
              <div className="seg-d">
                <strong
                  style={{
                    color: "var(--ink)",
                    fontFamily: "Archivo, sans-serif",
                    fontWeight: 700,
                    display: "block",
                    marginBottom: 6,
                  }}
                >
                  {s.title}
                </strong>
                {s.body}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>

    <section className="band" id="earn">
      <div className="wrap">
        <div className="head-2col">
          <div>
            <span className="kicker">
              <span className="n">02</span> What you earn on
            </span>
            <h2 style={{ marginTop: 18 }}>
              0.30% of the volume
              <br />
              you bring in.
            </h2>
          </div>
          <p className="lead measure">
            Every time someone you referred moves money, you earn a slice of
            Rift's fee on it — automatically, on these flows. It comes out of
            what Rift keeps, so the people you refer pay exactly what they'd pay
            anyway.
          </p>
        </div>
        <div className="segs" style={{ marginTop: 40 }}>
          {EARNS.map((e, i) => (
            <Reveal key={e.label} className="seg">
              <div className="seg-name">{`0${i + 1}`}</div>
              <div className="seg-d">
                <strong
                  style={{
                    color: "var(--ink)",
                    fontFamily: "Archivo, sans-serif",
                    fontWeight: 700,
                    display: "block",
                    marginBottom: 6,
                  }}
                >
                  {e.label}
                </strong>
                {e.body}
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>

    <section className="cta">
      <div className="wrap">
        <div className="cta-card">
          <span className="cta-eyebrow">Partner program</span>
          <h2>Start earning on your network.</h2>
          <p>
            Link your Rift app and get your dashboard in under a minute. Your
            referral code is already waiting in your wallet.
          </p>
          <div className="cta-btns">
            <Link className="btn cta-btn btn-lg" to="/partners/dashboard">
              Become a partner {I.arrow}
            </Link>
            <a className="tlink cta-tlink" href="mailto:admin@riftfi.com?subject=Rift%20Partner%20Program">
              Talk to us {I.arrowR}
            </a>
          </div>
        </div>
      </div>
    </section>
    <InstitutionalFooter />
  </Fragment>
);
