# Scholera: Modules and Announcements prototype (take-home)

A working prototype of the two pages, for both roles, built with React, Vite and TypeScript.

## Run

```
npm install
npm run dev
```

## Demo accounts (test data only)

| Role      | Email                     | Password   |
|-----------|---------------------------|------------|
| Professor | anita.rao@scholera.edu     | prof123    |
| Student   | aditya.jadhav@scholera.edu | student123 |

Signing in takes both roles straight to **Modules**. Routes are role-based: the same URL shows the professor view or the student view, and students never see drafts, failed uploads or read receipts.

## What's real

- **Storage:** app state lives in `localStorage` and uploaded file bytes in IndexedDB, so everything survives a refresh. Open a professor tab and a student tab side by side and they stay in sync.
- **Seed data:** week 14 of CS 301 has 15 modules, 120 files, 200 students in 4 sections and 7 announcements. Use *Reset demo data* in the sidebar to start over.
- **Simulated network:** upload progress (about 12% of uploads fail on purpose so you can see Retry), delivery to 200 inboxes, and scheduled sends.

## Flows to try

1. As the professor, retry the failed reading, then click **Publish to 200 students** with *Also send announcement* ticked. You'll see the announcement deliver.
2. As the student, the published module shows as **Next class · Module 15** with **New** badges. Open an announcement and the professor's read count goes up.
3. As the professor, on a sent announcement, click **Remind the N who haven't seen it**. The student sees a reminder tag on that unread item.
4. Schedule a draft from the inline scheduler, or write a new announcement. Sending asks for confirmation first.

## Deploy

This is a static SPA. `vercel.json` rewrites every path to `index.html`. On Netlify or Render, add a matching `/* -> /index.html` rewrite.
