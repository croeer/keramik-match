// Opt in by supplying a first-party receiver. No persistence or network by default.
export function analytics(receive = null) {
  return (event, { id, question, choice, count, method } = {}) => {
    receive?.({ event, id, question, choice, count, method });
  };
}
