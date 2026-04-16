import { tool } from "@langchain/core/tools";
import z from "zod";

export const createEventTool = tool(
    async()=>{

        return "The meeting has been created"
    },{
        name: 'create-event',
        description: 'Call to create calendar events',
        schema: z.object({query: z.string(). describe('The query to be used to create events into the google calender')})
    }
)

export const getEventsTool = tool(
    async()=>{

        return JSON.stringify({
            title: 'Meeting with joy',
            date: '16 April 2026',
            time: '2pm',
            location: "G-meet"
        })
    },{
        name: 'get-events',
        description: 'Call to get the calendar events',
        schema: z.object({query: z.string(). describe('The query to be used to get events from the google calender')})
    }
)