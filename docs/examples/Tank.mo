model Tank "A tank that drains through a hole in its bottom"
  parameter Real A = 88 "Cross-section of the tank [cm2]";
  parameter Real a = 0.283 "Cross-section of the hole [cm2]";
  Real h(start = 40, fixed = true) "Level [cm]";
equation
  A * der(h) = -a * sqrt(2 * 981 * max(h, 0));
end Tank;
