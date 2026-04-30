# Remodel Project Tracker

This is a small installable remodel tracker app. It stores your project data in the browser on the device you use.

It also includes a Facilities Management expansion for importing the Meals on Wheels Master Calendar workbook. Use **Load Backup / Excel** to load either a JSON backup or an `.xlsx` / `.xlsm` workbook. Facilities data is saved into the same local browser storage and included in backups.

Facilities views include:

- Facilities Dashboard
- Maintenance Calendar
- Recurring Maintenance
- Fleet
- Mileage Log
- Repair Log
- Walkthrough Checklist

The app can print the standard remodel report plus facilities summary, and the Facilities Dashboard includes quick print buttons for monthly, open issues, fleet, and walkthrough reports.

Contractor bids can store Google Drive PDF links. Upload each bid PDF to Drive, copy the sharing link, and paste it into the bid form. If the PDF text can be copied, paste that text into the bid extractor box and click **Extract Bid Info** to fill common fields such as amount, timeline, allowances, included scope, exclusions, and inclusion flags.

## Google Sync

This version includes a Google backend URL field plus **Save to Google** and **Load from Google** buttons. The current backend URL is prefilled in the app. Use **Save to Google** after important changes, then use **Load from Google** on another device to pull the same tracker data.

Keep using **Save Backup** for extra safety before major imports or edits.

## Use It On This Computer

Open `index.html` in a browser. This works offline as a local file.

## Install On iPhone Or iPad

Apple devices need the app to be served from a website address before they can install it cleanly and cache it offline.

1. Put this folder on a static host such as GitHub Pages, Netlify, Vercel, or another HTTPS website.
2. Open the website in Safari on the iPhone or iPad.
3. Tap Share.
4. Tap Add to Home Screen.
5. Open it from the Home Screen once while online so the offline cache is saved.

After that, the app can open offline from the Home Screen.

## Install On Mac

Open the hosted website in Safari, then use File > Add to Dock when available. Chrome and Edge can also install it from their app/install menu.

## Important

Data is saved in the browser on that device. Use Export JSON before switching devices, clearing browser data, or making a backup.
