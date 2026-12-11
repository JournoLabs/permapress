import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(import.meta.dirname, '..')
const imgDir = path.join(root, 'packages/app/src/assets/img')

const img = (rel) => {
  const p = path.join(imgDir, rel)
  const buf = fs.readFileSync(p)
  const ext = path.extname(rel).slice(1).toLowerCase()
  const mime =
    ext === 'svg'
      ? 'image/svg+xml'
      : ext === 'jpg' || ext === 'jpeg'
        ? 'image/jpeg'
        : 'image/png'
  return `data:${mime};base64,${buf.toString('base64')}`
}

const easScreenshot = img('eas_screenshot.png')
const marco = img('marco-djallo-1jv75Geggco-unsplash.jpg')
const tyler = img('tyler-nix-WVl1N2C2zEA-unsplash.jpg')
const easLogo = img('eas_logo.png')
const ethereum = img('ethereum_logotype_landscape_purple.png')
const arweave = img('arweave_logotype.png')
const thirdweb = img('thirdweb-wordmark-dark.png')
const metamask = img('SVG_MetaMask_Horizontal_Color.svg')

const geistPath = path.join(root, 'packages/app/src/assets/fonts/Geist-Variable.woff2')
const geistExists = fs.existsSync(geistPath)
const geistFace = geistExists
  ? `@font-face {
  font-family: "Geist";
  src: url("data:font/woff2;base64,${fs.readFileSync(geistPath).toString('base64')}") format("woff2-variations");
  font-weight: 100 900;
  font-style: normal;
  font-display: swap;
}`
  : ''

const year = new Date().getFullYear()
const clip =
  'polygon(74.1% 44.1%, 100% 61.6%, 97.5% 26.9%, 85.5% 0.1%, 80.7% 2%, 72.5% 32.5%, 60.2% 62.4%, 52.4% 68.1%, 47.5% 58.3%, 45.2% 34.5%, 27.5% 76.7%, 0.1% 64.9%, 17.9% 100%, 27.6% 76.8%, 76.1% 97.7%, 74.1% 44.1%)'

const icon = {
  globeOff: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-white" aria-hidden="true"><path d="M20.542 15.534A9 9 0 0 0 11.996 3a9.7 9.7 0 0 0-1.732.15M7.4 7.49a9 9 0 0 0-.176 12.086"/><path d="M2 2 22 22"/><path d="M12 2v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m19.07 4.93-1.41 1.41"/><path d="M22 22 2 2"/></svg>`,
  lock: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-white" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`,
  refreshCw: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-white" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>`,
  fingerprint: `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-6 w-6 text-white" aria-hidden="true"><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M2 12a10 10 0 0 1 18-6"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M9 6.8a6 6 0 0 1 9 5.2v2"/></svg>`,
  sprout: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="absolute left-1 top-1 h-5 w-5 text-fuchsia-600" aria-hidden="true"><path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10"/><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z"/></svg>`,
  gallery: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="absolute left-1 top-1 h-5 w-5 text-fuchsia-600" aria-hidden="true"><path d="M7 2h10"/><path d="M5 6h14"/><rect width="18" height="12" x="3" y="10" rx="2"/></svg>`,
  arrowDown: `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="absolute left-1 top-1 h-5 w-5 text-fuchsia-600" aria-hidden="true"><path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="M11 4h10"/><path d="M11 8h7"/><path d="M11 12h4"/></svg>`,
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PermaPress: Truly personal publishing — Designer export</title>
  <meta name="description" content="Your content is always yours ... anywhere in space or time." />
  <script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Audiowide&display=swap" rel="stylesheet" />
  <style type="text/tailwindcss">
    @theme {
      --font-sans: "Geist", ui-sans-serif, system-ui, sans-serif;
      --font-heading: "Geist", ui-sans-serif, system-ui, sans-serif;
      --font-audiowide: "Audiowide", sans-serif;
    }
  </style>
  <style>
${geistFace}
    html, body {
      height: 100%;
      width: 100%;
      margin: 0;
      padding: 0;
      font-family: "Geist", ui-sans-serif, system-ui, sans-serif;
      background: #fff;
      color: #111827;
    }
    a { color: inherit; text-decoration: none; }
    .font-audiowide { font-family: "Audiowide", sans-serif !important; }
    .sr-only {
      position: absolute;
      width: 1px;
      height: 1px;
      padding: 0;
      margin: -1px;
      overflow: hidden;
      clip: rect(0, 0, 0, 0);
      white-space: nowrap;
      border-width: 0;
    }
  </style>
</head>
<body class="bg-white antialiased">
  <!-- Static export of packages/app/src/pages/WebHomePage.tsx for design review.
       Self-contained: images + Geist font are embedded. Needs network for Tailwind CDN + Audiowide. -->

  <!-- Hero -->
  <section class="bg-white w-full min-h-dvh flex flex-col justify-center items-center md:pb-24">
    <div class="relative isolate px-6 pt-14 lg:px-8">
      <div class="absolute inset-x-0 -top-40 -z-10 transform-gpu blur-3xl sm:-top-80" aria-hidden="true">
        <div
          class="relative left-[calc(50%-11rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 rotate-[30deg] bg-gradient-to-tr from-[#a3e635] to-[#22d3ee] opacity-15 sm:left-[calc(50%-30rem)] sm:w-[72.1875rem]"
          style="clip-path: ${clip};"
        ></div>
      </div>
      <div class="mx-auto max-w-3xl py-32 sm:py-48 lg:py-56">
        <div class="text-center">
          <h1 class="text-4xl font-bold tracking-tight text-gray-900 sm:text-6xl">
            Truly personal publishing
          </h1>
          <p class="mt-6 text-lg leading-8 text-gray-600 max-w-2xl mx-auto">
            Your content is always yours ... from anywhere in space or time.
          </p>
          <div class="mt-10 flex items-center justify-center gap-x-6">
            <a
              href="#get-started"
              class="rounded-md bg-fuchsia-600 px-3.5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-fuchsia-500 focus-visible:outline focus-visible:outline-offset-2 focus-visible:outline-fuchsia-600"
            >
              Get started
            </a>
            <a href="#learn-more" class="text-sm font-semibold leading-6 text-gray-900">
              Learn more <span aria-hidden="true">→</span>
            </a>
          </div>
        </div>
      </div>
      <div class="absolute inset-x-0 top-[calc(100%-13rem)] -z-10 transform-gpu blur-3xl sm:top-[calc(100%-30rem)]" aria-hidden="true">
        <div
          class="relative left-[calc(50%+3rem)] aspect-[1155/678] w-[36.125rem] -translate-x-1/2 bg-gradient-to-tr from-[#a3e635] to-[#22d3ee] opacity-15 sm:left-[calc(50%+36rem)] sm:w-[72.1875rem]"
          style="clip-path: ${clip};"
        ></div>
      </div>
    </div>
  </section>

  <!-- Section One: Open source features -->
  <section id="learn-more" class="bg-white pb-24 py-32 md:py-0 mb-24">
    <div class="mx-auto max-w-7xl px-6 lg:px-8">
      <div class="mx-auto max-w-2xl lg:text-center">
        <h2 class="text-base font-semibold leading-7 text-fuchsia-600">Open source</h2>
        <p class="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          No server to trust. No business to rely on.
        </p>
        <p class="mt-6 text-lg leading-8 text-gray-600">
          PermaPress is a client for Seed Protocol, a decentralized approach for publishing and sharing content.
        </p>
      </div>
      <div class="mx-auto mt-16 max-w-2xl sm:mt-20 lg:mt-24 lg:max-w-4xl">
        <dl class="grid max-w-xl grid-cols-1 gap-x-8 gap-y-10 lg:max-w-none lg:grid-cols-2 lg:gap-y-16">
          <div class="relative pl-16">
            <dt class="text-base font-semibold leading-7 text-gray-900">
              <div class="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-600">
                ${icon.globeOff}
              </div>
              Offline first
            </dt>
            <dd class="mt-2 text-base leading-7 text-gray-600">Import, create, and edit content locally in the browser. Publish to the decentralized web when you are ready.</dd>
          </div>
          <div class="relative pl-16">
            <dt class="text-base font-semibold leading-7 text-gray-900">
              <div class="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-600">
                ${icon.lock}
              </div>
              Sustainably stored
            </dt>
            <dd class="mt-2 text-base leading-7 text-gray-600">Integrates with IPFS, Arweave, and other decentralized storage networks -- enough redundancy for plausible permanence.</dd>
          </div>
          <div class="relative pl-16">
            <dt class="text-base font-semibold leading-7 text-gray-900">
              <div class="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-600">
                ${icon.refreshCw}
              </div>
              Always discoverable
            </dt>
            <dd class="mt-2 text-base leading-7 text-gray-600">Content is indexed on Ethereum and visible to all Seed Protocol clients.</dd>
          </div>
          <div class="relative pl-16">
            <dt class="text-base font-semibold leading-7 text-gray-900">
              <div class="absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-lg bg-fuchsia-600">
                ${icon.fingerprint}
              </div>
              Endlessly flexible
            </dt>
            <dd class="mt-2 text-base leading-7 text-gray-600">Compatible with any of today&apos;s data formats ... or tomorrow&apos;s.</dd>
          </div>
        </dl>
      </div>
    </div>
  </section>

  <!-- Section Two: Seed Protocol -->
  <section class="bg-white pb-24 sm:py-32 overflow-hidden">
    <div class="mx-auto max-w-7xl px-6 lg:px-8">
      <div class="mx-auto grid max-w-2xl grid-cols-1 gap-x-8 gap-y-16 sm:gap-y-20 lg:mx-0 lg:max-w-none lg:grid-cols-2">
        <div class="lg:pr-8 lg:pt-4">
          <div class="lg:max-w-lg">
            <h2 class="text-base font-semibold leading-7 text-fuchsia-600">Seed Protocol</h2>
            <p class="mt-2 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">Powered by Ethereum</p>
            <p class="mt-6 text-lg leading-8 text-gray-600">
              Built on top of <a class="text-sky-600" href="https://attest.sh">Ethereum Attestation Service (EAS)</a>, Seed Protocol uses a few simple patterns to enable
              a shared data layer for decentralized applications.
            </p>
            <dl class="mt-10 max-w-xl space-y-8 text-base leading-7 text-gray-600 lg:max-w-none">
              <div class="relative pl-9">
                <dt class="inline font-semibold text-gray-900">
                  ${icon.sprout}
                  Everything is a seed.
                </dt>
                <dd class="inline"> A seed is a permanent hash that points to dynamic content. Seeds can be anything: text, images, videos, or any new media in the future.</dd>
              </div>
              <div class="relative pl-9">
                <dt class="inline font-semibold text-gray-900">
                  ${icon.gallery}
                  Seeds have versions
                </dt>
                <dd class="inline"> Track changes and audit edit history with versions. Like Git, but onchain.</dd>
              </div>
              <div class="relative pl-9">
                <dt class="inline font-semibold text-gray-900">
                  ${icon.arrowDown}
                  Filter by most recent.
                </dt>
                <dd class="inline"> When you publish changes, those automatically show up in readers&apos; feeds.</dd>
              </div>
            </dl>
          </div>
        </div>
        <img
          src="${easScreenshot}"
          alt="Ethereum Attestation Service screenshot"
          class="w-[48rem] max-w-none rounded-xl shadow-xl ring-1 ring-gray-400/10 sm:w-[57rem] md:-ml-4 lg:-ml-0"
          width="2432"
          height="1442"
        />
      </div>
    </div>
  </section>

  <!-- Section Three: Quote -->
  <section class="bg-white py-16 sm:py-24 mt-12">
    <div class="mx-auto max-w-7xl sm:px-6 lg:px-8">
      <div class="relative overflow-hidden bg-gray-900 px-6 py-20 shadow-xl sm:rounded-3xl sm:px-10 sm:py-24 md:px-12 lg:px-20">
        <img
          class="absolute inset-0 h-full w-full object-cover brightness-150 saturate-0"
          src="${marco}"
          width="1097"
          height="845"
          alt=""
        />
        <div class="absolute inset-0 bg-gray-900/90 mix-blend-multiply"></div>
        <div class="absolute -left-80 -top-56 transform-gpu blur-3xl" aria-hidden="true">
          <div
            class="aspect-[1097/845] w-[68.5625rem] bg-gradient-to-r from-[#ff4694] to-[#776fff] opacity-[0.45]"
            style="clip-path: ${clip};"
          ></div>
        </div>
        <div class="hidden md:absolute md:bottom-16 md:left-[50rem] md:block md:transform-gpu md:blur-3xl" aria-hidden="true">
          <div
            class="aspect-[1097/845] w-[68.5625rem] bg-gradient-to-r from-[#ff4694] to-[#776fff] opacity-25"
            style="clip-path: ${clip};"
          ></div>
        </div>
        <div class="relative mx-auto max-w-2xl lg:mx-0">
          <figure>
            <h2 class="text-white text-2xl">Radical Transparency for a Radical Act</h2>
            <blockquote class="mt-6 text-lg font-semibold text-white sm:text-xl sm:leading-8">
              <p>
                &quot;If you aren&apos;t careful, the newspapers will have you hating the people who are being oppressed and loving the people who are doing the oppressing.&quot;
              </p>
            </blockquote>
            <figcaption class="mt-6 text-base text-white">
              <div class="font-semibold">Malcom X</div>
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  </section>

  <!-- Section Four: Filtered, Not Censored -->
  <section id="get-started" class="mx-auto mt-32 max-w-7xl px-6 sm:mt-40 lg:px-8 mb-36">
    <div class="mx-auto flex max-w-2xl flex-col items-end justify-between gap-16 lg:mx-0 lg:max-w-none lg:flex-row">
      <div class="w-full lg:max-w-lg lg:flex-auto">
        <h2 class="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
          Filtered, Not Censored
        </h2>
        <p class="mt-6 text-xl leading-8 text-gray-600">
          On <a class="text-sky-600" href="https://seedprotocol.io" target="_blank" rel="noreferrer">Seed Protocol</a>, anyone can publish anything. The good, the bad, the ugly. The apps built on top curate the
          content for their audience.
        </p>
        <img
          src="${tyler}"
          alt=""
          class="mt-16 aspect-[6/5] w-full rounded-2xl bg-gray-50 object-cover lg:aspect-auto lg:h-[34.5rem]"
        />
      </div>
      <div class="w-full lg:max-w-xl lg:flex-auto">
        <h3 class="sr-only">Vote with your feet</h3>
        <ul class="mt-0 mb-12 divide-y divide-gray-100">
          <li class="py-8">
            <dl class="relative flex flex-wrap gap-x-3">
              <dt class="sr-only">Subhead</dt>
              <dd class="w-full flex-none text-lg font-semibold tracking-tight text-gray-900">Vote with your feet</dd>
              <dt class="sr-only">Text</dt>
              <dd class="mt-2 w-full flex-none text-base leading-7 text-gray-600">Each Seed Protocol app has its own moderation policy for the same content. If you don’t like it, you can switch to a different app. Or build your own.</dd>
            </dl>
          </li>
          <li class="py-8">
            <dl class="relative flex flex-wrap gap-x-3">
              <dt class="sr-only">Subhead</dt>
              <dd class="w-full flex-none text-lg font-semibold tracking-tight text-gray-900">New business models</dd>
              <dt class="sr-only">Text</dt>
              <dd class="mt-2 w-full flex-none text-base leading-7 text-gray-600">Monetizing attention? That&apos;s so 2010. Get paid for the value your content provides, not the eyeballs it commands.</dd>
            </dl>
          </li>
          <li class="py-8">
            <dl class="relative flex flex-wrap gap-x-3">
              <dt class="sr-only">Subhead</dt>
              <dd class="w-full flex-none text-lg font-semibold tracking-tight text-gray-900">It&apos;s all there</dd>
              <dt class="sr-only">Text</dt>
              <dd class="mt-2 w-full flex-none text-base leading-7 text-gray-600">No more Way Back Machine or Internet Archive necessary. Everything published by PermaPress on Seed Protocol is part of the permanent public record.</dd>
            </dl>
          </li>
        </ul>
        <div class="mt-8 flex border-t border-gray-100 pt-8">
          <a href="#" class="text-sm font-semibold leading-6 text-indigo-600 hover:text-indigo-500">
            Learn more <span aria-hidden="true">&rarr;</span>
          </a>
        </div>
      </div>
    </div>
  </section>

  <!-- Logo cloud -->
  <div class="bg-white py-24 sm:py-32">
    <div class="mx-auto max-w-7xl px-6 lg:px-8">
      <h2 class="text-center text-lg font-semibold leading-8 text-gray-900">
        Built on open source
      </h2>
      <div class="mx-auto mt-10 grid max-w-lg grid-cols-4 items-center gap-x-8 gap-y-10 sm:max-w-xl sm:grid-cols-6 sm:gap-x-10 lg:mx-0 lg:max-w-none lg:grid-cols-5 opacity-70">
        <div class="relative flex flex-row items-center justify-center col-span-2 h-[48px] w-[158px] object-contain lg:col-span-1">
          <img class="grayscale" src="${easLogo}" alt="Ethereum Attestation Service logo" width="40" height="40" />
          <span class="text-3xl font-audiowide">EAS</span>
        </div>
        <div class="relative w-[158px] h-[48px]">
          <img class="grayscale col-span-2 max-h-12 w-full object-contain lg:col-span-1" src="${ethereum}" alt="Ethereum logo" />
        </div>
        <div class="relative w-[158px] h-[48px]">
          <img class="col-span-2 max-h-12 w-full object-contain lg:col-span-1" src="${arweave}" alt="Arweave logo" />
        </div>
        <div class="relative w-[158px] h-[48px]">
          <img class="grayscale col-span-2 max-h-12 w-full object-contain sm:col-start-2 lg:col-span-1" src="${thirdweb}" alt="Thirdweb logo" />
        </div>
        <div class="relative w-[158px] h-[48px]">
          <img class="grayscale col-span-2 col-start-2 max-h-12 w-full object-cover sm:col-start-auto lg:col-span-1" src="${metamask}" alt="Metamask logo" />
        </div>
      </div>
    </div>
  </div>

  <!-- Footer -->
  <footer class="relative isolate mt-16 border-t border-gray-200/70 bg-white">
    <div aria-hidden="true" class="absolute inset-x-0 top-0 -z-10 h-44 bg-gradient-to-b from-fuchsia-50/70 to-transparent"></div>
    <div class="mx-auto grid max-w-7xl gap-12 px-6 py-16 lg:grid-cols-3 lg:px-8">
      <div class="lg:col-span-1">
        <h2 class="text-lg font-semibold tracking-tight text-gray-900">PermaPress</h2>
        <p class="mt-4 max-w-sm text-sm leading-6 text-gray-600">
          A truly personal publishing experience powered by decentralized infrastructure and open standards.
        </p>
        <div class="mt-6 flex items-center gap-4">
          <a href="https://farcaster.xyz/journodao" target="_blank" rel="noreferrer" class="text-sm font-medium text-gray-600 transition-colors hover:text-fuchsia-600">Farcaster</a>
          <a href="https://github.com/journolabs/" target="_blank" rel="noreferrer" class="text-sm font-medium text-gray-600 transition-colors hover:text-fuchsia-600">GitHub</a>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-8 sm:gap-10 lg:col-span-2 lg:justify-items-end">
        <div class="min-w-40">
          <h3 class="text-sm font-semibold leading-6 text-gray-900">Product</h3>
          <ul class="mt-4 space-y-3">
            <li><a href="#" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">Editor</a></li>
            <li><a href="#" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">Publications</a></li>
            <li><a href="#" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">Activity</a></li>
          </ul>
        </div>
        <div class="min-w-40">
          <h3 class="text-sm font-semibold leading-6 text-gray-900">Developers</h3>
          <ul class="mt-4 space-y-3">
            <li><a href="https://seedprotocol.io" target="_blank" rel="noreferrer" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">Seed Protocol</a></li>
            <li><a href="https://attest.sh" target="_blank" rel="noreferrer" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">EAS</a></li>
            <li><a href="https://github.com/journolabs/" target="_blank" rel="noreferrer" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">GitHub</a></li>
            <li><a href="https://journolabs.xyz" target="_blank" rel="noreferrer" class="text-sm leading-6 text-gray-600 transition-colors hover:text-fuchsia-600">JournoLabs</a></li>
          </ul>
        </div>
      </div>
    </div>
    <div class="border-t border-gray-200/80">
      <div class="mx-auto flex max-w-7xl flex-col gap-3 px-6 py-5 text-sm text-gray-500 sm:flex-row sm:items-center sm:justify-between lg:px-8">
        <p>© ${year} PermaPress. Built for the long arc.</p>
        <p class="text-xs uppercase tracking-wide text-gray-400">Open source • Offline first • Ethereum native</p>
      </div>
    </div>
  </footer>
</body>
</html>
`

const outPath = path.join(root, 'web-homepage-designer.html')
fs.writeFileSync(outPath, html)
const mb = (fs.statSync(outPath).size / 1024 / 1024).toFixed(2)
console.log(`Wrote ${outPath} (${mb} MB)`)
console.log(`Geist embedded: ${geistExists}`)
