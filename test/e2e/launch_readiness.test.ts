/**
 * Launch-Readiness Regression Suite (First 20 Real Users)
 *
 * Prevents regressions in critical launch blockers:
 * - Discover pool uses authenticated SSR client (not anon key under RLS)
 * - NotificationsFeed passes req.from_id to respondToConnect
 * - AuthForm gates demo login behind NODE_ENV === "development"
 * - OnboardingForm captures professional_title and intent_filter
 * - WorkspaceBoard uses deterministic deliverable checks (no fabricated SQL/test claims)
 */

import fs from 'node:fs';
import path from 'node:path';
import { describe, test, assert } from './test_framework';

const ROOT_DIR = path.resolve(__dirname, '../..');

function readRel(relPath: string): string {
  return fs.readFileSync(path.join(ROOT_DIR, relPath), 'utf-8');
}

describe('Launch-Readiness Regression Suite', () => {
  test('LR-1: loadCompletedOperators uses authenticated server client instead of anon key', () => {
    const dataTs = readRel('lib/data.ts');
    const discoverPage = readRel('app/discover/page.tsx');
    const fnSection = dataTs.slice(
      dataTs.indexOf('export async function loadCompletedOperators'),
      dataTs.indexOf('export async function loadSneakPeekProfiles')
    );

    assert.ok(
      !fnSection.includes('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
      'loadCompletedOperators must not use NEXT_PUBLIC_SUPABASE_ANON_KEY under RLS'
    );
    assert.ok(
      fnSection.includes('supabaseClient ?? (await createClient())'),
      'loadCompletedOperators must default to authenticated createClient()'
    );
    assert.ok(
      discoverPage.includes('loadCompletedOperators(supabase)'),
      'DiscoverPage must pass authenticated supabase client to loadCompletedOperators'
    );
  });

  test('LR-2: NotificationsFeed passes req.from_id to handleConnect/respondToConnect', () => {
    const feed = readRel('components/NotificationsFeed.tsx');
    const page = readRel('app/notifications/page.tsx');

    assert.match(feed, /handleConnect\(req\.id,\s*req\.from_id,\s*"declined"\)/);
    assert.match(feed, /handleConnect\(req\.id,\s*req\.from_id,\s*"accepted"\)/);
    assert.match(feed, /respondToConnect\(fromUserId,\s*status\)/);
    assert.ok(
      page.includes('senderIds.size > 0'),
      'NotificationsPage must guard empty senderIds before .in() query'
    );
  });

  test('LR-3: AuthForm gates 1-click demo login behind development mode', () => {
    const authForm = readRel('components/AuthForm.tsx');

    assert.match(authForm, /const isDev = process\.env\.NODE_ENV === "development"/);
    assert.match(authForm, /if \(!isDev\) return;/);
    assert.match(authForm, /\{isDev && \(/);
  });

  test('LR-4: OnboardingForm captures professional_title and wires INTENT_FILTERS with setIntent', () => {
    const onboarding = readRel('components/OnboardingForm.tsx');

    assert.ok(onboarding.includes('INTENT_FILTERS'), 'Must import and render INTENT_FILTERS');
    assert.ok(onboarding.includes('setIntent(item)'), 'Must wire setIntent on pill click');
    assert.ok(
      onboarding.includes('id="professional-title"'),
      'Must provide dedicated professional-title input'
    );
    assert.ok(
      onboarding.includes('value={professionalTitle.trim() || category || "Software & IT"}'),
      'Must bind professional_title hidden field to professionalTitle state'
    );
    assert.ok(
      !onboarding.includes('Take Selfie'),
      'Must not expose unsaved camera selfie tab'
    );
  });

  test('LR-5: WorkspaceBoard uses deterministic deliverable checks without fabricated security claims', () => {
    const board = readRel('components/WorkspaceBoard.tsx');

    assert.ok(!board.includes('0 SQL injection vectors'), 'Must not contain fabricated SQL injection claims');
    assert.ok(!board.includes('298 / 298 tests passed'), 'Must not contain hardcoded test pass claims');
    assert.ok(!board.includes('Math.random()'), 'Must not randomize verification scores');
    assert.ok(board.includes('Valid HTTPS Deliverable Link'), 'Must validate HTTPS deliverable link');
    assert.ok(board.includes('Partner Dual Sign-Off'), 'Must track partner dual sign-off honestly');
  });

  test('LR-6: SiteHeader links Workspaces & Alerts and middleware protects all app routes', () => {
    const header = readRel('components/SiteHeader.tsx');
    const middleware = readRel('lib/supabase/middleware.ts');

    assert.ok(header.includes('href="/workspaces"'), 'SiteHeader must link to /workspaces');
    assert.ok(header.includes('href="/notifications"'), 'SiteHeader must link to /notifications');
    for (const route of ['/workspaces', '/dashboard', '/notifications']) {
      assert.ok(middleware.includes(`"${route}"`), `Middleware PROTECTED must include ${route}`);
    }
  });

  test('LR-7: Navbar .primary-btn enforces crisp white text on accent background', () => {
    const css = readRel('app/globals.css');
    assert.match(css, /\.nav a\.primary-btn\s*\{[\s\S]*?color:\s*#ffffff;/);
  });

  test('LR-8: Icon buttons in workspace sidebar and chat composer set padding: 0', () => {
    const sidebar = readRel('components/workspace/MacOSWorkspaceSidebar.tsx');
    const chat = readRel('components/ChatInterface.tsx');

    assert.ok(sidebar.includes('padding: 0,'), 'Sidebar 28x28 icon buttons must reset button padding');
    assert.ok(chat.includes('padding: 0,'), 'Chat 32x32 send button must reset button padding');
  });

  test('LR-9: WorkspaceBoard removes double plus and WorkspacePage marks workspaces active', () => {
    const board = readRel('components/WorkspaceBoard.tsx');
    const wsPage = readRel('app/workspace/[id]/page.tsx');

    assert.ok(!board.includes('<span>+ Assign Task</span>'), 'Must not render double plus on Assign Task button');
    assert.ok(wsPage.includes('current="workspaces"'), 'WorkspacePage must highlight workspaces in SiteHeader');
  });

  test('LR-10: Anti-fake trust layer surfaces Proof Linked filters and honest Self-Reported signals', () => {
    const grid = readRel('components/DiscoverGrid.tsx');
    const card = readRel('components/watermelon/expandable-event-card.tsx');

    assert.ok(grid.includes('showProofOnly'), 'DiscoverGrid must support Proof Linked Only filtering');
    assert.ok(grid.includes('Proof Linked Only'), 'DiscoverGrid must render Proof Linked Only filter button');
    assert.ok(card.includes('Proof Linked'), 'ExpandableProfileCard must show Proof Linked badge when present');
    assert.ok(card.includes('No Proof Link Yet'), 'ExpandableProfileCard must flag missing proof links');
    assert.ok(card.includes('4D Self-Reported'), 'ExpandableProfileCard must mark 4D scores honestly as Self-Reported');
  });
});
