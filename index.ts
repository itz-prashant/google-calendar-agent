import { ChatGroq } from "@langchain/groq";
import { createEventTool, getEventsTool } from "./tools";
import { END, MemorySaver, MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import type { AIMessage } from "@langchain/core/messages";
import readline from "node:readline/promises"
import { CallbackHandler } from "@langfuse/langchain";
import { NodeSDK } from "@opentelemetry/sdk-node";
import { LangfuseSpanProcessor } from "@langfuse/otel";
 
const sdk = new NodeSDK({
  spanProcessors: [new LangfuseSpanProcessor()],
});
 
sdk.start();
 
// Initialize the Langfuse CallbackHandler
const langfuseHandler = new CallbackHandler();

const tools = [createEventTool, getEventsTool];

const model = new ChatGroq({
  model: "openai/gpt-oss-120b",
  temperature: 0,
}).bindTools(tools);

/**
 * Assistant node
 */

async function callModel(state: typeof MessagesAnnotation.State) {
  const response = await model.invoke(state.messages);

  return { messages: [response] };
}

/**
 * Tool node
 */

const toolNode = new ToolNode(tools);

/**
 * Conditional Edge
 */

function shouldContinue(state: typeof MessagesAnnotation.State){
    const lastMessage = state.messages[state.messages.length - 1] as AIMessage
    // console.log('lastMessage', lastMessage)

    if(lastMessage.tool_calls?.length){
        return 'tools'
    }

    return '__end__'
}

const graph = new StateGraph(MessagesAnnotation)
  .addNode("assistant", callModel)
  .addNode('tools', toolNode)
  .addEdge('__start__', 'assistant')
  .addEdge('tools', 'assistant')
  .addConditionalEdges('assistant', shouldContinue, {
    __end__: END,
    tools: 'tools'
  })

const checkpointer = new MemorySaver()

const app = graph.compile({checkpointer});

async function main(){

  const config = {
    configurable: {thread_id: '1'}, 
    callbacks: [langfuseHandler] 
  }

  const rl = readline.createInterface({input: process.stdin, output: process.stdout})

  while(true){
    const userInput = await rl.question("you: ")

    if(userInput === "bye") break
        const currentTime = new Date().toLocaleString("sv-SE").replace(" ", "T")
        const timeZoneString = Intl.DateTimeFormat().resolvedOptions().timeZone
        const result = await app.invoke({
        messages: [
          {
            role: 'system',
            content: `You are personal assistant.
            Current dateTime: ${currentTime}
            Current timezone string = ${timeZoneString}
            `
          },
          {role: 'user', content: userInput },
        ]
    }, config)
    console.log('Ai:', result.messages[result.messages.length - 1]?.content)
  }

  rl.close()
}

main()