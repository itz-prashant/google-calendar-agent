import { tool } from "@langchain/core/tools";
import { google } from "googleapis";
import z from "zod";


const createEventSchema = z.object({
      summary: z.string().describe('The title of the event'),
      start: z.object({
        dateTime: z.string().describe('The  date time start of the event.'),
        timeZone: z.string().describe('Current IANA timeZone string')
      }),
      end: z.object({
        dateTime: z.string().describe('The date time end of the event.'),
        timeZone: z.string().describe('The end time zone of the event in UTC')
      }),
      attendees: z.array(z.object({
        email: z.string().describe("The email of the attendee"),
        displayName: z.string().describe("The name of the attendee")
      }))
    })

type EventData = z.infer<typeof createEventSchema>


// type attendee = {
//   email: string
//   displayName: string
// }

// type EventData = {
//   summary: string
//   start: {
//     dateTime: string,
//     timeZone: string
//   }
//   end: {
//     dateTime: string,
//     timeZone: string
//   }
//   attendees: attendee[]
// }

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  "http://localhost:4000/callback"
);

oauth2Client.setCredentials({
  access_token: process.env.GOOGLE_ACCESS_TOKEN,
  refresh_token: process.env.GOOGLE_REFRESH_TOKEN
})

const calendar = google.calendar({ version: "v3", auth: oauth2Client });

export const createEventTool = tool(
  async (eventData: EventData) => {

    console.log("event data", eventData)

    const {summary, start, end, attendees} = eventData

    const response = await calendar.events.insert({
      calendarId: 'primary',
      sendUpdates: "all",
      conferenceDataVersion: 1,
      requestBody:{
        summary,
        start,
        end,
        attendees,
        conferenceData:{
          createRequest: {
            requestId: crypto.randomUUID(),
            conferenceSolutionKey : {
              type: 'hangoutsMeet'
            }
          }
        }
      }
    })
console.log("response", response)

if(response.statusText == "OK"){
  return "The meeting has been created";
}
    return "Could not create meeting.";
  },
  {
    name: "create-event",
    description: "Call to create calendar events",
    schema: createEventSchema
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
        timeMin:  z.string().describe("The from dateTime to get evnets."),   
        timeMax:  z.string().describe("The to dateTime to get event")     
    }),
  }
);
