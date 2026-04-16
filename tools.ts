import { tool } from "@langchain/core/tools";
import { google } from "googleapis";
import z, { endsWith } from "zod";
import tokens from "./tokens.json";

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  "http://localhost:4000/callback"
);

oauth2Client.setCredentials(tokens);

const calendar = google.calendar({ version: "v3", auth: oauth2Client });

export const createEventTool = tool(
  async () => {
    return "The meeting has been created";
  },
  {
    name: "create-event",
    description: "Call to create calendar events",
    schema: z.object({
      query: z
        .string()
        .describe(
          "The query to be used to create events into the google calender"
        ),
    }),
  }
);

export const getEventsTool = tool(
  async (params) => {
    /**
     * timeMin
     * timeMax
     * q
     */
console.log('params', params)
    const {q, timeMin, timeMax} = params
    try {
      const response = await calendar.events.list({
        calendarId: 'primary', //"qpgupta@gmail.com",
        q,
        timeMin,
        timeMax
      });

      const result = response.data.items?.map((event)=>{
         return {
            id: event.id,
            summary: event.summary,
            status: event.status,
            organizer: event.organizer,
            start: event.start,
            ends: event.end,
            attendees: event.attendees,
            meetingLink: event.hangoutLink,
            eventType: event.eventType,
            location: event.location
         }
      })

        // console.log("response", result);
        return JSON.stringify(result);
    } catch (error) {
      console.log("error", error);
    }

    return "Failed to connect to the calender.";
  },
  {
    name: "get-events",
    description: "Call to get the calendar events",
    schema: z.object({
      q: z.string()
        .describe(`The query to be used to get events from google calender.
            It can be one these values:Summary, description, location, attendees display name, attendees email, organiser\'s name, organiser\'s email.`),  
        timeMin:  z.string().describe("The from dateTime in UTC format for the event"),   
        timeMax:  z.string().describe("The to dateTime in UTC format for the event")     
    }),
  }
);
