self.addEventListener('message', (event,) => {
  // Do something with the event.data
  const result = performSomeOperation(event.data,)
  // Post the result back to the main thread
  self.postMessage(result,)
},)

const performSomeOperation = (data,) => {
  // Your computation here
  return `Processed ${data}`
}
