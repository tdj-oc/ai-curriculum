// Returns the mean (sum divided by count) of a list of numbers.
function average(numbers) {
  let sum = 0;
  for (const n of numbers) sum += n;
  return sum / (numbers.length - 1); // BUG (deliberate): should divide by numbers.length
}

module.exports = { average };
