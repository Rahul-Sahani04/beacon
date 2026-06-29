import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Roll up yesterday's events for all registered sites at 02:00 UTC daily
crons.cron("daily rollup", "0 2 * * *", internal.rollup.rollupYesterday, {});

export default crons;
