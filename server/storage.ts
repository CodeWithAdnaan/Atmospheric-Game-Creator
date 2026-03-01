import { db } from "./db";
import { leaderboard, type InsertLeaderboard, type LeaderboardEntry } from "@shared/schema";
import { desc } from "drizzle-orm";

export interface IStorage {
  getTopLeaderboard(limit?: number): Promise<LeaderboardEntry[]>;
  createLeaderboardEntry(entry: InsertLeaderboard): Promise<LeaderboardEntry>;
}

export class DatabaseStorage implements IStorage {
  async getTopLeaderboard(limit: number = 10): Promise<LeaderboardEntry[]> {
    return await db.select().from(leaderboard).orderBy(desc(leaderboard.depthReached)).limit(limit);
  }

  async createLeaderboardEntry(entry: InsertLeaderboard): Promise<LeaderboardEntry> {
    const [newEntry] = await db.insert(leaderboard).values(entry).returning();
    return newEntry;
  }
}

export const storage = new DatabaseStorage();
