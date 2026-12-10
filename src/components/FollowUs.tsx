import { Facebook, Instagram } from 'lucide-react';
import { SOCIAL_PROFILES } from '../lib/seo';

const ICONS = { Instagram, Facebook } as const;

/** The closing block on the home, hub and show pages: ProgDealer on Instagram and Facebook. */
export default function FollowUs() {
  return (
    <section className="block follow" id="follow" aria-labelledby="follow-title">
      <div className="wrap">
        <div className="follow-card">
          <div className="follow-copy">
            <div className="eyebrow">Hidden track · Follow ProgDealer</div>
            <h2 id="follow-title">Prog gigs in your feed</h2>
            <p>What's on tonight, bands on tour and festival lineups, on Instagram and Facebook.</p>
          </div>
          <div className="follow-links">
            {SOCIAL_PROFILES.map((p) => {
              const Icon = ICONS[p.name];
              return (
                <a key={p.name} className="follow-link" href={p.url} target="_blank" rel="me noopener">
                  <Icon size={22} aria-hidden="true" />
                  <span className="fl-text"><b>{p.name}</b><i>{p.handle}</i></span>
                </a>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/** The "Follow" column of the footer. */
export function FollowColumn() {
  return (
    <div>
      <span className="label">Follow</span>
      {SOCIAL_PROFILES.map((p) => {
        const Icon = ICONS[p.name];
        return (
          <a key={p.name} href={p.url} target="_blank" rel="me noopener">
            <Icon size={14} aria-hidden="true" /> {p.name}
          </a>
        );
      })}
    </div>
  );
}
