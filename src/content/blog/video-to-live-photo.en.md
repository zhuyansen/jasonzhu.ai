---
title: "How to Turn a Video Into a Live Photo on iPhone (2026)"
updated: "2026-12-03"
excerpt: "iPhone Photos can't turn a video into a Live Photo. Compare 4 working ways—TikTok, apps, online converters, and Samsung Motion Photos—plus wallpaper fixes."
---

**Short answer (JasonZhu.AI 2026 guide):** Neither the iPhone Photos app nor Apple Shortcuts can natively turn a video into a Live Photo—Apple only supports the reverse ([Live Photo to video](https://support.apple.com/en-ca/105029)). To convert MP4/MOV clips into a moving Lock Screen wallpaper, use TikTok's **Share → Live Photo**, a converter app like intoLive, an online JPG+MOV tool with Mac AirDrop, or Android Motion Photos.

## Quick Method Comparison (2026)

| Method / Tool | Native Live Photo Output? | Best Source Video | Cost & Watermark | Best For |
|---|---|---|---|---|
| **iPhone Photos / Apple Shortcuts** | ❌ **No** (one-way Live Photo → video/GIF only) | — | Free | Save your time—no native iOS reverse action exists |
| **TikTok Share → Live Photo** (Method 1) | ✅ **Yes** (30 seconds, no extra app) | Downloadable TikTok clips | Free, keeps TikTok logo watermark | Turning a TikTok clip into a wallpaper fast |
| **Third-Party Apps (e.g., intoLive)** (Method 2) | ✅ **Yes** (full trim & key-frame control) | Camera Roll MP4 / MOV, screen recordings, AI clips | Free tier has watermark & 1–2s cap; paid subscription removes | Your own clips & watermark-free footage |
| **Online Converter + Mac AirDrop** (Method 3) | ⚠️ **Partial** (needs companion app or JPG+MOV AirDrop) | Desktop videos; no-install workflow | Often free, no watermark | Clips sitting on a Mac |
| **Android / Samsung Motion Photo** (Method 4) | 🔄 **Different format** (extract video or transfer via Google Photos) | Samsung / Pixel Motion Photos or videos | Free (built-in Gallery export) | Android users or Samsung-to-iPhone transfers |

Most people want this for one reason: a **moving Lock Screen wallpaper**. That walkthrough—including fixes for sound, blur, and "motion not supported"—is covered below.

> **Turning AI clips or short animations into Live Photos?** Browse our curated [Claude 5.5 video & motion prompt library](/en/prompts/claude-opus-5-5), or [grab the free Top 50 tested AI visual prompts pack](#subscribe-cta) below.

---

## What a Live Photo actually is (and why a plain video won't do)

A Live Photo is not a short video. It is **a still photo plus a short clip, stored as a pair** — the camera records [what happens 1.5 seconds before and after you take the picture](https://support.apple.com/en-us/104966), so about three seconds of motion around one key photo.

That's why you can't just rename an MP4. A converter has to:

1. **Trim** your video to a few seconds,
2. **Pick a key frame** to be the still photo,
3. **Save both parts as a linked pair** in your Photos library.

Every method below does those three steps for you. The differences are where the video comes from and how much control you get over the trim and the key frame.

---

## Method 1: Turn a TikTok video into a Live Photo (no extra app)

TikTok has this built in on iPhone. Tested on an iPhone in October 2026:

1. Open the video in TikTok.
2. Tap **Share** (the arrow on the right).
3. The share sheet has three rows: people to send to, apps (Repost, Copy link, X, WhatsApp…), and actions. In the **bottom row of actions**, next to **Download**, tap **Live Photo** (the round icon; **动态照片** if your TikTok is in Chinese). Swipe the row sideways if it's off screen.

![TikTok share sheet: Live Photo sits in the bottom row, next to Download and Share as GIF](public/blog/video-to-live-photo/tiktok-share-live-photo.png)

4. A few seconds later it's in your Photos app. Open it and you'll see the **LIVE** badge in the top-left corner: it's a real Live Photo, ready to set as wallpaper.

![The saved video in the Photos app shows the LIVE badge](public/blog/video-to-live-photo/photos-live-badge.png)

Two things to know:

- **It keeps TikTok's watermark.** The TikTok logo stays in the corner of the Live Photo, and it will show on your Lock Screen too. If you need a clean one, use a video you have without the watermark and method 2.

![The TikTok logo stays in the corner of the saved Live Photo](public/blog/video-to-live-photo/tiktok-watermark.webp)

- **If you don't see Live Photo:** the creator has turned off downloads for that video. The option only appears on videos that can be downloaded.

This is the quickest way to make a TikTok video a Live Photo or a live wallpaper, but it only works for TikTok videos — not for clips you shot yourself.

---

## Method 2: Use a video to Live Photo app (videos already on your iPhone)

For a video in your Camera Roll — an MP4 you downloaded, a screen recording, a clip you filmed — a converter app is the easiest route. **intoLive** is the best-known; VideoToLive and other "video to live wallpaper" apps on the App Store work the same way.

The steps in intoLive:

1. Open intoLive and choose the video.
2. **Trim** it to the part you want. Keep it short — the result plays for only a few seconds.
3. **Choose the key photo** (the frame shown when the photo isn't playing).
4. Tap **Make**, then **Save as Live Photo**.

Things to know before you pick an app:

- **Free versions are limited.** Expect a watermark, a cap on video length, or both; the paid version removes them. Check the current limits on the App Store page, they change.
- **Shorter, steadier clips work best,** especially for wallpaper (see troubleshooting below).
- **The app needs access to your Photos library** to save the pair.

This is also the answer to "how to make a video in a Live Photo on iPhone without TikTok": an app like this is the only on-device way.

### What intoLive users run into (2,056 App Store reviews)

intoLive is rated **4.6 from about 114,000 ratings** in the US App Store, so most people get what they came for: the happy reviews say it's "really quick and easy". But I read **2,056 written reviews from seven App Store regions** (US, UK, Canada, Australia, Japan, mainland China, Taiwan; collected October 3, 2026). Of the 740 written since 2024, **386 are one or two stars** — written reviews lean negative, but they show exactly where people get stuck. The recurring problems, and what to do about each:

| What users report | Share of 1–2★ reviews since 2024 | What to do |
|---|---|---|
| **Charged after the free trial**, refund refused; weekly plans renewing for weeks | 7% | Before the trial ends: **Settings → your name → Subscriptions → intoLive → Cancel Subscription**. Deleting the app does not cancel it. Already charged? Request a refund at [reportaproblem.apple.com](https://reportaproblem.apple.com). |
| **Export is slow, fails ("cannot open") or the app crashes** | 18% | Keep the clip to a few seconds, free up storage, update the app; test on a short clip first. |
| **The result isn't recognized as a Live Photo, or won't work as a wallpaper** (reports from iOS 18.6 and iOS 26) | 8% | Check for the **LIVE** badge in Photos and try it as a wallpaper *before* paying. Reviews don't point to one setting that always works, so test your own clip first. |
| **Free version: watermark, very short clips (1–2 s), 1080p cap**, some clips sped up | about 5% each | That's the free tier. If you need it clean or longer, that's what the paid plan sells; if not, the TikTok route (method 1) costs nothing. |
| **Previously bought it once, now asked to subscribe** | 6% | Reviewers say the old purchase didn't carry over. Look for a restore option in the app's settings before paying again, and ask the developer or [Apple](https://reportaproblem.apple.com) if it isn't honored. |
| **Ads**, including one fake "your iPhone has 72 viruses" ad (Japan) | 13% | Don't tap through in-app ads; close them. |

In mainland China there's an extra trap: **17 reviews describe an in-app login or ad that asks for your phone number and an SMS code, and that code signs you up for a monthly carrier-billed package** (one cites ¥25 a month). Never enter an SMS code inside the app.

#### In users' own words

(Excerpts from App Store reviews, with region, date and app version; Chinese and Japanese ones translated.)

- **Charged after the trial:** "Charged me $10 after I got a free trial." (US, 2026-09-30, v4.4.2); "Forgot to cancel after subscribing, and it charged me seven weeks in a row" (mainland China, 2026-08-18, v4.4.0)
- **Export fails or crashes:** "Says 'cannot open' when trying to save video as Live Photo." (US, 2026-08-12, v4.4.0); "I waited a whole hour and still haven't been able to export the live wallpaper" (US, 2026-06-07, v4.3.5); "It always crashes on export, right when it's almost done" (mainland China, 2024-10-30, v4.2.2)
- **Won't work as a wallpaper:** "My phone won't even recognize one of the wallpapers" (US, 2026-09-29, v4.4.1); "After updating to iOS 18.6.2, the exported Live Photo can't be used on the Lock Screen" (mainland China, 2025-08-28, v4.3.4); "Doesn't work on iOS 26, and doesn't move" (Japan, 2026-05-20, v4.3.5)
- **Free-tier limits:** "live photo is sped up for some reason… slaps their watermark on your export" (UK, 2026-08-19, v4.4.0); "Terrible, it only makes one second" (Taiwan, 2026-03-13, v4.3.5); "You can only make a Live Photo in 1080p maximum" (Australia, 2026-01-11, v4.3.5)
- **Bought it once, now a subscription:** "I paid ¥18 for it before, why do I have to pay again for a subscription?" (mainland China, 2026-09-26, v4.4.1)
- **SMS-code carrier billing:** "The page jumps straight to a carrier billing service, and entering the code charges you" (mainland China, 2026-09-15, v4.4.1)
- **The happy ones:** "Really quick and easy to do" (UK, 2026-09-23); "Downloads really aren't slow, and you don't have to pay to download" (Taiwan, 2026-08-24)

#### How the complaints changed over time

| Period | Written reviews | 1–2★ | Share |
|---|---|---|---|
| 2024, Jan–Jun | 131 | 43 | 33% |
| 2024, Jul–Dec | 201 | 136 | **68%** |
| 2025, Jan–Jun | 117 | 57 | 49% |
| 2025, Jul–Dec | 112 | 61 | 54% |
| 2026, Jan–Jun | 116 | 59 | 51% |
| 2026, Jul–Sep | 63 | 30 | 48% |

- **The late-2024 peak was one bad release.** On October 2–4, 2024, mainland China got 55 negative reviews of version 4.2.0, 52 of them saying it crashed on launch, shortly after iOS 18 came out. Version 4.2.2 fixed the crash, and the complaints moved to one-to-two-second clips, the watermark and the paywall.
- **Since 2025 about half the written reviews are negative,** and the complaints have shifted from crashes to charges and to results that won't work as a wallpaper.
- **Read the shares, not the counts.** Apple's public review feed returns only the latest ~500 reviews per region, so each region covers a different stretch of time (mainland China from April 2024, the US from June 2025), and counts from different periods aren't comparable.

**Bottom line:** for a single TikTok clip, use method 1. If you use intoLive, run the free version on a short test clip, check that the result shows LIVE and works as a wallpaper, and if you do start a trial, set a reminder to cancel it.

---

## Method 3: Use an online video to Live Photo converter

If you don't want to install an app, or your video is on a computer, there are free online converters. **I tried two in October 2026 with a 5-second test clip, and neither hands you a finished Live Photo in the browser.** They take one of two routes:

**Route 1: the website trims, an app finishes.** On livephoto.video you upload the video, keep a 3-second window (the duration can't be changed), pick the aspect ratio and background, and press *Convert*. What you download is a **short video**, and the page tells you to finish in its iPhone app, LivePix. Its own FAQ explains why: iOS only recognizes Live Photos that are packaged on the device.

![livephoto.video: after converting you get "Download Video" and "Next: finish in LivePix", not a Live Photo](public/blog/video-to-live-photo/online-livephoto-video.png)

**Route 2: the website builds the pair, you move it over.** tools.video says it makes "a real iOS Live Photo" and processes the video in your browser ("0 Uploads"). According to its own instructions, you get a ZIP with **IMG_0001.JPG and IMG_0001.MOV**; you unzip it on a Mac and **AirDrop both files together** to your iPhone, where Photos shows the pair as one Live Photo. It allows clips of **0.5 to 6 seconds**. In my test the page froze in Chrome after the upload, twice, so I couldn't confirm the last step.

![tools.video: free, no ads, no sign-up, and "0 Uploads": the video stays in your browser](public/blog/video-to-live-photo/online-tools-video.png)

What that means for you:

- **An online converter alone rarely finishes the job on an iPhone.** Expect either to install an app anyway (route 1) or to need a Mac and AirDrop (route 2). If you're on the iPhone already, method 2 is fewer steps.
- **Send the JPG and the MOV together.** Saved one by one (from Files or Safari), they stay a separate photo and video.
- **Check where the video goes.** Some converters upload it to their server; tools.video says it doesn't. Fine for a meme either way, but think twice with private footage.
- **Clip length is capped:** 3 seconds by default on livephoto.video, 0.5–6 seconds on tools.video.

---

## Method 4: Android & Samsung Motion Photos (Plus Reverse Extraction)

"Live Photo" is Apple's format. Android's equivalent is the **Motion Photo** (Google Pixel and Samsung phones both use it): a single `.jpg` or `.heic` image file with a few seconds of `.mp4` video appended inside.

- **Taking new ones:** turn on Motion Photos in your camera app.
- **From an existing video:** there's no built-in "video to Motion Photo" button in Google Photos or Samsung Gallery; you need a third-party app.
- **For a moving wallpaper:** Android doesn't need a Live Photo at all — many launchers and wallpaper apps can use a **video file directly** as a live wallpaper.
- **Extract the video out of a Samsung Motion Photo:** Open it in **Samsung Gallery → `⋮` (three dots) → Export → Video** to save the standalone MP4. For desktop batches, `exiftool -b -EmbeddedVideoFile motion.jpg > video.mp4` pulls out the embedded clip losslessly.
- **Convert a Samsung Motion Photo to an iPhone Live Photo:** Back up the original file to **Google Photos** from Samsung (avoid messaging apps like WhatsApp, which strip the embedded video), then download it on your iPhone through Google Photos — iOS saves it as a working **Live Photo**.

---

## How to set your Live Photo as a moving Lock Screen wallpaper

Once the Live Photo is in your Photos app:

1. Open **Settings → Wallpaper → Add New Wallpaper**.
2. Tap **Photos** and choose your Live Photo.
3. Make sure the **Live Photo (motion) button** is on.
4. Tap **Add**, then **Set as Wallpaper Pair** (or customize the Home Screen separately).

Apple's own walkthrough: [Set a Live Photo as your Lock Screen wallpaper](https://support.apple.com/en-is/120734).

**Important:** the motion only plays on the **Lock Screen**, and iOS plays Lock Screen Live Wallpapers **silently** by design. On the Home Screen the same photo is still.

### If it doesn't move, looks blurry, or has no sound

- **"Motion not available" / "This type of motion is not supported":** iOS rejects some Live Photos as wallpaper. Commonly reported fixes are a shorter clip (1–3 seconds), less camera shake, and a different key frame — remake the Live Photo with a steadier few seconds and try again.
- **It moved before but stopped:** turn off **Low Power Mode** (Settings → Battery). Live wallpaper motion doesn't play while it's on.
- **It's blurry or cropped:** the Lock Screen is 9:16 portrait; a landscape video gets zoomed and cropped hard. Use a vertical high-res clip (and note free converter tiers often cap output at 1080p).
- **No sound on the Lock Screen:** Expected iOS behavior—Live Photos play audio when you press and hold inside the Photos app, but Lock Screen wallpapers are silent.

> ✨ **Creating AI videos or motion graphics for your Live Wallpaper?** Short, smooth 2–3 second vertical AI loops convert into the cleanest iPhone Lock Screen wallpapers via Method 2. Explore ready-to-adapt motion prompts in the [Claude Opus 5.5 Prompt & Motion Library](/en/prompts/claude-opus-5-5), or browse creative utilities in the [JasonZhu.AI Tools Directory](/en/tools).

---

## Which method should you use?

- **The video is on TikTok →** Share → Live Photo. Thirty seconds, nothing to install (it keeps the TikTok logo).
- **It's your own video on your iPhone →** a converter app. Most control over the trim and the key frame.
- **It's on your Mac →** an online converter that gives you the JPG + MOV pair, then AirDrop both to the iPhone.
- **You're on Android / Samsung →** Motion Photos, direct video wallpapers, or Google Photos transfer to convert Samsung Motion Photos to iPhone Live Photos.

---

## FAQ

### Can I use iPhone Shortcuts to turn a video into a Live Photo?

No. Apple Shortcuts only includes actions to convert a Live Photo into a video or GIF—there is no native Shortcuts action that packages a standard MP4/MOV into a paired Live Photo. Use TikTok's share menu (method 1) or a converter app (method 2) instead.

### How do I extract video from a Samsung Motion Photo or convert it to an iPhone Live Photo?

To extract the MP4 on a Samsung phone, open the Motion Photo in **Samsung Gallery**, tap **`⋮` → Export → Video** (on a computer, `exiftool -b -EmbeddedVideoFile file.jpg > video.mp4` extracts the raw clip). To convert it to an iPhone Live Photo, upload the uncompressed original to **Google Photos** on Samsung and download it via Google Photos on your iPhone—avoid sending through WhatsApp or chat apps that strip embedded video.

### How long can a Live Photo be, and what are the resolution limits?

A Live Photo shot on an iPhone camera lasts about 3 seconds (1.5 seconds before and after the shutter). Converters similarly trim videos to 1–6 seconds (for example, intoLive's free tier is commonly capped at 1–2 seconds and 1080p, livephoto.video defaults to 3 seconds, and tools.video supports 0.5–6 seconds). Use vertical 9:16 clips for wallpapers so iOS doesn't crop and blur landscape footage.

### Why is my Live Photo Lock Screen wallpaper silent, blurry, or not moving?

Lock Screen Live Wallpapers are silent by iOS design—audio only plays inside the Photos app. Blurriness comes from cropping a landscape video onto a vertical screen or from free-tier 1080p/compression limits. If it doesn't move or says motion isn't supported, turn off Low Power Mode and re-export a shorter, steadier clip with a cleaner key frame.

### Can I turn a video into a Live Photo without an app?

Only if the video is on TikTok (Share → Live Photo). Online converters either send you to an app for the last step or need a Mac and AirDrop (method 3), and the iPhone Photos app itself can't do it — Apple only offers the reverse, [Live Photo to video](https://support.apple.com/en-ca/105029).

### How do I make a video a live wallpaper on iPhone?

Turn the video into a Live Photo first (any method above), then set it in Settings → Wallpaper with the Live Photo button on. It will move on the Lock Screen only.

### Can I convert an MP4 to a Live Photo?

Yes. MP4 and MOV are what converter apps and online converters accept. The converter does the trim and saves the still-plus-clip pair that the Photos app recognizes as a Live Photo.

### I saved a video from Instagram or YouTube. How do I make it my moving Lock Screen?

Use method 2: open the saved video in a converter app such as intoLive, trim it to the few seconds you want, save it as a Live Photo, then set it in Settings → Wallpaper with the Live Photo button on. Pick a vertical part of the video, since the Lock Screen crops landscape footage.

### The TikTok video has no "Live Photo" button. What can I do?

The button is missing because the creator turned off downloads for that video, and TikTok respects that setting. There's no TikTok option to override it; pick a video that allows downloads, or use a clip you have the right to use.

### Is intoLive free, and how do I cancel the subscription?

The download is free, and the free tier works, but App Store reviewers report a watermark, 1–2 second clip limits, and a 1080p cap; removing them requires a paid subscription that auto-renews after the free trial. To cancel, go to **Settings → your name → Subscriptions → intoLive → Cancel Subscription** before the trial ends (deleting the app does not cancel it). If already charged, request a refund at [reportaproblem.apple.com](https://reportaproblem.apple.com).

### Can I do this on a Mac?

The Photos app on the Mac doesn't convert videos to Live Photos either. Use an online converter or a Mac converter app, and make sure the result lands in your Photos library as a Live Photo (with iCloud Photos on, it then appears on your iPhone) rather than as a separate image and video file.

## Further Reading

> **The One-Line Summary:** The iPhone won't turn a video into a Live Photo by itself: use **TikTok's Share → Live Photo** for TikTok clips, a **converter app like intoLive** for your own videos, or an **online converter plus a Mac and AirDrop** if the video is on your computer — then set it as a Lock Screen wallpaper, where it's the only place a Live Photo moves.

- 🎨 **[Claude Opus 5.5 Prompt & Motion Library](/en/prompts/claude-opus-5-5)** — AI animation & visual prompts ready to turn into custom Lock Screen wallpapers
- 🧰 **[JasonZhu.AI Tools Directory](/en/tools)** — Curated AI, creator, and workflow utilities
- 🧭 **[AI Free Learning Guide](/en/ai-learning-guide)** — Structured free AI learning paths for builders and creators
