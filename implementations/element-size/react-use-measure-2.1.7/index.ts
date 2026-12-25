// react-use-measure 2.1.7 from node_modules (ConnectKit depends on ^2.1.1). It only changes the return shape.
import useMeasure from "react-use-measure";

export const useElementSize = () => {
  const [ref, bounds] = useMeasure();
  return [ref, { width: bounds.width, height: bounds.height }] as const;
};
