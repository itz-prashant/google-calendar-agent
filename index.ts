import { ChatGroq } from "@langchain/groq";
import { createEventTool, getEventsTool } from "./tools";
import { END, MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import type { AIMessage } from "@langchain/core/messages";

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

const app = graph.compile();

async function main(){

    const result = await app.invoke({
        messages: [{role: 'user', content: 'can you create a 2 hour meeting with Prashant (prashantnike.6@gmail.com) at 1pm (17 april) about frontend discussion?' }]
    })

    console.log('Ai:', result.messages[result.messages.length - 1]?.content)
}

main()